import {
  estimateByteSize,
  redactHeaders,
  safeSerialize,
  tryParseJson,
  type NetworkRequestEndPayload,
  type NetworkRequestErrorPayload,
  type NetworkRequestStartPayload,
  type RedactionOptions,
} from '@granite-devtools/protocol'

export interface NetworkInterceptorOptions {
  emit: (type: string, payload: unknown) => void
  redaction: RedactionOptions
  maxBodySize: number
  shouldIgnoreUrl: (url: string) => boolean
}

const DEFAULT_IGNORED_PATTERNS = [
  /localhost:8081\/(symbolicate|logs|status|message|hot)/i,
  /127\.0\.0\.1:8081\/(symbolicate|logs|status|message|hot)/i,
  /10\.0\.2\.2:8081\/(symbolicate|logs|status|message|hot)/i,
  /clients3\.google\.com\/generate_204/i,
]

let requestCounter = 0
const nextRequestId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${(++requestCounter).toString(36)}`

const parseResponseHeaders = (raw: string): Record<string, string> => {
  const out: Record<string, string> = {}
  if (!raw) return out
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim()
    const value = line.slice(idx + 1).trim()
    if (key) out[key] = value
  }
  return out
}

const serializeBody = (
  body: unknown,
  maxBodySize: number,
  redaction: RedactionOptions,
): {data: unknown; size: number; isTruncated: boolean} => {
  if (body === undefined || body === null) {
    return {data: undefined, size: 0, isTruncated: false}
  }
  const prepared = typeof body === 'string' ? tryParseJson(body) : body
  const size = estimateByteSize(prepared)
  const isTruncated = size > maxBodySize
  const data = safeSerialize(prepared, {
    maxStringLength: Math.min(maxBodySize, 64 * 1024),
    redaction,
  })
  return {data, size, isTruncated}
}

export const shouldIgnoreDefaultUrl = (
  url: string,
  extra: Array<string | RegExp> = [],
): boolean => {
  if (DEFAULT_IGNORED_PATTERNS.some((re) => re.test(url))) return true
  return extra.some((rule) =>
    typeof rule === 'string' ? url.includes(rule) : rule.test(url),
  )
}

interface TrackedXhrMeta {
  requestId: string
  method: string
  url: string
  headers: Record<string, string>
  startedAt: number
  ttfbMs?: number
  ignored: boolean
}

const XHR_META_KEY = '__graniteDevtoolsMeta__'

/**
 * Patches XMLHttpRequest (which underlies RN's `fetch`, `axios`, and `GNRequest`)
 * so every HTTP request is captured once without double-reporting.
 */
export const installNetworkInterceptor = (
  opts: NetworkInterceptorOptions,
): (() => void) => {
  if (typeof XMLHttpRequest === 'undefined') {
    return () => undefined
  }

  const proto = XMLHttpRequest.prototype as XMLHttpRequest & {
    [XHR_META_KEY]?: TrackedXhrMeta
  }
  const origOpen = proto.open
  const origSetHeader = proto.setRequestHeader
  const origSend = proto.send

  const patchedOpen = function (
    this: XMLHttpRequest & {[XHR_META_KEY]?: TrackedXhrMeta},
    method: string,
    url: string | URL,
    ...rest: unknown[]
  ) {
    const urlStr = String(url)
    this[XHR_META_KEY] = {
      requestId: nextRequestId('xhr'),
      method: (method || 'GET').toUpperCase(),
      url: urlStr,
      headers: {},
      startedAt: 0,
      ignored: opts.shouldIgnoreUrl(urlStr),
    }
    return (origOpen as (...args: unknown[]) => unknown).apply(this, [
      method,
      url,
      ...rest,
    ])
  }

  const patchedSetHeader = function (
    this: XMLHttpRequest & {[XHR_META_KEY]?: TrackedXhrMeta},
    header: string,
    value: string,
  ) {
    const meta = this[XHR_META_KEY]
    if (meta && !meta.ignored) {
      meta.headers[header] = String(value)
    }
    return origSetHeader.call(this, header, value)
  }

  const patchedSend = function (
    this: XMLHttpRequest & {[XHR_META_KEY]?: TrackedXhrMeta},
    body?: Document | XMLHttpRequestBodyInit | null,
  ) {
    const meta = this[XHR_META_KEY]
    if (!meta || meta.ignored) {
      return origSend.call(this, body)
    }

    meta.startedAt = Date.now()
    const reqBody = serializeBody(body, opts.maxBodySize, opts.redaction)
    const startPayload: NetworkRequestStartPayload = {
      requestId: meta.requestId,
      source: 'xhr',
      method: meta.method,
      url: meta.url,
      headers: redactHeaders(meta.headers, opts.redaction),
      body: reqBody.data,
      bodySize: reqBody.size,
      startedAt: meta.startedAt,
    }
    opts.emit('request.start', startPayload)

    let finished = false
    const finishError = (message: string, isAborted: boolean) => {
      if (finished) return
      finished = true
      const endedAt = Date.now()
      const errPayload: NetworkRequestErrorPayload = {
        requestId: meta.requestId,
        message,
        durationMs: Math.max(0, endedAt - meta.startedAt),
        endedAt,
        isAborted,
      }
      opts.emit('request.error', errPayload)
    }

    const onReadyStateChange = () => {
      if (this.readyState === 2 && meta.ttfbMs === undefined) {
        meta.ttfbMs = Math.max(0, Date.now() - meta.startedAt)
      }
      if (this.readyState !== 4 || finished) return
      if (this.status === 0) {
        // Handled by error / abort / timeout listeners when present.
        return
      }
      finished = true
      const endedAt = Date.now()
      const rawHeaders = this.getAllResponseHeaders?.() ?? ''
      let responseValue: unknown
      try {
        if (!this.responseType || this.responseType === 'text') {
          responseValue = this.responseText
        } else if (this.responseType === 'json') {
          responseValue = this.response
        } else {
          responseValue = `[${this.responseType} response]`
        }
      } catch {
        responseValue = '[unreadable response]'
      }
      const resBody = serializeBody(
        responseValue,
        opts.maxBodySize,
        opts.redaction,
      )
      const endPayload: NetworkRequestEndPayload = {
        requestId: meta.requestId,
        status: this.status,
        statusText: this.statusText,
        headers: redactHeaders(
          parseResponseHeaders(rawHeaders),
          opts.redaction,
        ),
        body: resBody.data,
        bodySize: resBody.size,
        durationMs: Math.max(0, endedAt - meta.startedAt),
        endedAt,
        ttfbMs: meta.ttfbMs,
        isTruncated: resBody.isTruncated,
      }
      opts.emit('request.end', endPayload)
    }

    this.addEventListener?.('readystatechange', onReadyStateChange)
    this.addEventListener?.('error', () =>
      finishError('Network request failed', false),
    )
    this.addEventListener?.('abort', () =>
      finishError('Request aborted', true),
    )
    this.addEventListener?.('timeout', () =>
      finishError('Request timed out', false),
    )

    return origSend.call(this, body)
  }

  proto.open = patchedOpen as typeof proto.open
  proto.setRequestHeader = patchedSetHeader
  proto.send = patchedSend

  return () => {
    proto.open = origOpen
    proto.setRequestHeader = origSetHeader
    proto.send = origSend
  }
}
