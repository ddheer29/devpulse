import type {DevToolsClient} from '@granite-devtools/client'
import {
  describeError,
  describeShape,
  isSensitiveKey,
  redactHeaders,
  safeSerialize,
  type IntentTracePayload,
  type ScreenConfigPayload,
  type StoreChangePayload,
  type StorePrefix,
} from '@granite-devtools/protocol'

export interface GraniteAdapterOptions {
  /**
   * Extra dotted store path patterns whose values should only be reported by shape.
   */
  sensitiveStorePaths?: RegExp[]
  /**
   * When true, send full `DynamicScreen` JSON config objects (capped safely).
   * Defaults to true in dev.
   */
  includeScreenConfig?: boolean
  /**
   * When true, emit `network` events from `wrapMakeApiCall`. Defaults to false
   * so XHR interception in `@granite-devtools/client` does not double-report.
   */
  emitNetworkFromWrapper?: boolean
}

export interface StoreChangeInput {
  store: StorePrefix
  operation: 'write' | 'merge' | 'snapshot'
  path: string
  version: number
  screenRoute?: string
  isSuccess: boolean
  reason?: string
  previousValue?: unknown
  nextValue?: unknown
  /**
   * Force shape-only reporting even if path does not match sensitive patterns.
   */
  isSensitive?: boolean
}

export interface ScreenConfigInput {
  route: string
  title?: string
  components?: unknown[]
  overlays?: unknown[]
  actionflows?: unknown
  onLoad?: unknown[]
  mountDurationMs?: number
  rawConfig?: unknown
}

export interface GraniteAdapter {
  readonly isEnabled: boolean
  recordIntentTrace: (payload: IntentTracePayload) => void
  recordIntentActionResult: (params: {
    traceId: string
    intentId?: string
    actionType: string
    screenRoute?: string
    durationMs?: number
    result?: unknown
    error?: unknown
  }) => void
  recordStoreChange: (input: StoreChangeInput) => void
  recordStoreSnapshot: (
    store: StorePrefix,
    rootValue: Record<string, unknown>,
    screenRoute?: string,
  ) => void
  recordScreenConfig: (input: ScreenConfigInput) => void
  wrapMakeApiCall: <TArgs extends unknown[], TResult>(
    makeApiCall: (...args: TArgs) => Promise<TResult>,
  ) => (...args: TArgs) => Promise<TResult>
}

let reqSeq = 0

/**
 * Creates a Granite / gstack adapter attached to a generic DevToolsClient.
 * Preserves IntentLogger's shape-only safety invariant for sensitive values.
 */
export const createGraniteAdapter = (
  client: DevToolsClient,
  options: GraniteAdapterOptions = {},
): GraniteAdapter => {
  client.setGraniteFlag(true)
  const includeScreenConfig = options.includeScreenConfig ?? true
  const redaction = {
    ...client.redaction,
    sensitiveStorePaths: [
      ...(client.redaction.sensitiveStorePaths ?? []),
      ...(options.sensitiveStorePaths ?? []),
    ],
  }

  const recordIntentTrace = (payload: IntentTracePayload): void => {
    if (!client.isEnabled) return
    client.emit('granite', 'intent.trace', payload)
    if (payload.durationMs !== undefined && payload.actionType) {
      const now = Date.now()
      client.emit('perf', 'measure', {
        name: `intent:${payload.actionType}`,
        startTs: now - payload.durationMs,
        endTs: now,
        durationMs: payload.durationMs,
        category: 'intent',
        detail: {
          intentId: payload.intentId,
          outcome: payload.outcome,
          screenRoute: payload.screenRoute,
        },
      })
    }
  }

  const recordIntentActionResult: GraniteAdapter['recordIntentActionResult'] = ({
    traceId,
    intentId,
    actionType,
    screenRoute,
    durationMs,
    result,
    error,
  }) => {
    if (!client.isEnabled) return
    if (error !== undefined) {
      recordIntentTrace({
        traceId,
        intentId,
        actionType,
        screenRoute,
        phase: 'action.error',
        outcome: 'error',
        durationMs,
        errorSummary: describeError(error),
      })
      return
    }
    recordIntentTrace({
      traceId,
      intentId,
      actionType,
      screenRoute,
      phase: 'action.end',
      outcome: 'ok',
      durationMs,
      valueShape: describeShape(result),
    })
  }

  const recordStoreChange = (input: StoreChangeInput): void => {
    if (!client.isEnabled) return
    const shouldRedact =
      Boolean(input.isSensitive) || isSensitiveKey(input.path, redaction)

    const payload: StoreChangePayload = {
      store: input.store,
      operation: input.operation,
      path: input.path,
      version: input.version,
      screenRoute: input.screenRoute,
      isSuccess: input.isSuccess,
      reason: input.reason,
      previousShape: describeShape(input.previousValue),
      nextShape: describeShape(input.nextValue),
      isRedacted: shouldRedact,
      previousValue: shouldRedact
        ? undefined
        : safeSerialize(input.previousValue, {maxDepth: 5, redaction}),
      nextValue: shouldRedact
        ? undefined
        : safeSerialize(input.nextValue, {maxDepth: 5, redaction}),
    }
    client.emit('granite', 'store.change', payload)
  }

  const recordStoreSnapshot = (
    store: StorePrefix,
    rootValue: Record<string, unknown>,
    screenRoute?: string,
  ): void => {
    recordStoreChange({
      store,
      operation: 'snapshot',
      path: store,
      version: 0,
      screenRoute,
      isSuccess: true,
      nextValue: rootValue,
    })
  }

  const recordScreenConfig = (input: ScreenConfigInput): void => {
    if (!client.isEnabled) return
    const payload: ScreenConfigPayload = {
      route: input.route,
      title: input.title,
      componentCount: Array.isArray(input.components)
        ? input.components.length
        : 0,
      overlayCount: Array.isArray(input.overlays) ? input.overlays.length : 0,
      hasActionFlows: Boolean(input.actionflows),
      hasOnLoad: Array.isArray(input.onLoad) && input.onLoad.length > 0,
      mountDurationMs: input.mountDurationMs,
      config: includeScreenConfig
        ? safeSerialize(input.rawConfig ?? input, {maxDepth: 6, redaction})
        : undefined,
    }
    client.emit('granite', 'screen.config', payload)

    if (input.mountDurationMs !== undefined) {
      const now = Date.now()
      client.emit('perf', 'measure', {
        name: `screen:${input.route}`,
        startTs: now - input.mountDurationMs,
        endTs: now,
        durationMs: input.mountDurationMs,
        category: 'screen',
      })
    }
  }

  const wrapMakeApiCall: GraniteAdapter['wrapMakeApiCall'] = (makeApiCall) => {
    if (!client.isEnabled) return makeApiCall
    return async (...args) => {
      const req = (args[0] ?? {}) as {
        method?: string
        url?: string
        path?: string
        headers?: Record<string, string>
        data?: unknown
        body?: unknown
      }
      const startedAt = Date.now()
      const requestId = `gn-${startedAt.toString(36)}-${(++reqSeq).toString(36)}`
      const url = String(req.url ?? req.path ?? 'unknown')
      const method = String(req.method ?? 'GET').toUpperCase()

      if (options.emitNetworkFromWrapper) {
        client.emit('network', 'request.start', {
          requestId,
          source: 'granite',
          method,
          url,
          headers: redactHeaders(req.headers ?? {}, redaction),
          body: safeSerialize(req.body ?? req.data, {redaction}),
          startedAt,
        })
      }

      try {
        const result = await makeApiCall(...args)
        const endedAt = Date.now()
        const durationMs = Math.max(0, endedAt - startedAt)
        client.emit('perf', 'measure', {
          name: `${method} ${url}`,
          startTs: startedAt,
          endTs: endedAt,
          durationMs,
          category: 'api',
        })
        if (options.emitNetworkFromWrapper) {
          const r = result as {
            status?: number
            headers?: Record<string, string>
            data?: unknown
          }
          client.emit('network', 'request.end', {
            requestId,
            status: r?.status ?? 200,
            headers: redactHeaders(r?.headers ?? {}, redaction),
            body: safeSerialize(r?.data ?? r, {redaction}),
            durationMs,
            endedAt,
          })
        }
        return result
      } catch (error) {
        const endedAt = Date.now()
        if (options.emitNetworkFromWrapper) {
          client.emit('network', 'request.error', {
            requestId,
            message: describeError(error),
            durationMs: Math.max(0, endedAt - startedAt),
            endedAt,
          })
        }
        throw error
      }
    }
  }

  return {
    isEnabled: client.isEnabled,
    recordIntentTrace,
    recordIntentActionResult,
    recordStoreChange,
    recordStoreSnapshot,
    recordScreenConfig,
    wrapMakeApiCall,
  }
}
