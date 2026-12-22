import {
  PROTOCOL_VERSION,
  safeSerialize,
  type DevToolsEnvelope,
  type EventChannel,
  type PerfMeasurePayload,
  type SessionInfo,
} from '@granite-devtools/protocol'

import {installConsoleInterceptor} from './consoleInterceptor'
import {
  installNetworkInterceptor,
  shouldIgnoreDefaultUrl,
} from './networkInterceptor'
import {installFpsMonitor} from './perfMonitor'
import {
  resolveDefaultHost,
  resolveDefaultPort,
  WebSocketTransport,
} from './transport'
import type {DevToolsClient, DevToolsClientOptions, DevToolsPlugin} from './types'

const defaultIsEnabled = (): boolean => {
  const g = globalThis as {__DEV__?: boolean}
  return Boolean(g.__DEV__)
}

const randomId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

const detectPlatform = (): SessionInfo['platform'] => {
  const g = globalThis as {navigator?: {product?: string; userAgent?: string}}
  if (typeof g.navigator === 'undefined') return 'unknown'
  const ua = g.navigator.userAgent ?? ''
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  if (g.navigator.product === 'ReactNative') return 'unknown'
  return 'web'
}

const createNoopClient = (options: DevToolsClientOptions): DevToolsClient => ({
  isEnabled: false,
  sessionId: 'noop',
  deviceId: 'noop',
  redaction: options.redaction ?? {},
  start: () => undefined,
  stop: () => undefined,
  emit: () => undefined,
  log: () => undefined,
  mark: () => undefined,
  measure: () => undefined,
  recordRender: () => undefined,
  setGraniteFlag: () => undefined,
  use: () => () => undefined,
  isConnected: () => false,
})

/**
 * Creates a Granite DevTools client. Returns a zero-overhead no-op client
 * whenever `isEnabled` resolves to false (default: `__DEV__`).
 */
export const createDevToolsClient = (
  options: DevToolsClientOptions,
): DevToolsClient => {
  const isEnabled = options.isEnabled ?? defaultIsEnabled()
  if (!isEnabled) {
    return createNoopClient(options)
  }

  const platform = options.platform ?? detectPlatform()
  const sessionId = randomId('sess')
  const deviceId = (
    options.deviceName ??
    `${options.appName}-${platform}${options.osVersion ? `-${options.osVersion}` : ''}`
  )
    .replace(/\s+/g, '-')
    .toLowerCase()
  const host = options.host ?? resolveDefaultHost()
  const port = options.port ?? resolveDefaultPort()
  const redaction = options.redaction ?? {isEnabled: true}
  const startedAt = Date.now()
  let isGranite = Boolean(options.isGranite)
  let seq = 0
  let isStarted = false

  const marks = new Map<string, number>()
  const cleanups: Array<() => void> = []

  const shouldIgnoreUrl = (url: string): boolean => {
    if (url.includes(`:${port}`)) return true
    return shouldIgnoreDefaultUrl(url, options.ignoreUrls)
  }

  const transport = new WebSocketTransport({
    host,
    port,
    sessionId,
    deviceId,
    maxBufferSize: options.maxBufferSize ?? 600,
    flushIntervalMs: options.flushIntervalMs ?? 150,
    getSessionInfo: () => ({
      appName: options.appName,
      appVersion: options.appVersion,
      platform,
      osVersion: options.osVersion,
      deviceName: options.deviceName,
      isEmulator: options.isEmulator,
      isDev: defaultIsEnabled(),
      isGranite,
      startedAt,
    }),
    ignoreUrl: shouldIgnoreUrl,
    onCommand: options.onCommand,
  })

  const emit = <C extends EventChannel, P>(
    channel: C,
    type: string,
    payload: P,
  ): void => {
    const envelope: DevToolsEnvelope<C, string, P> = {
      v: PROTOCOL_VERSION,
      sessionId,
      deviceId,
      seq: ++seq,
      ts: Date.now(),
      channel,
      type,
      payload,
    }
    transport.enqueue(envelope)
  }

  const mark = (name: string, detail?: unknown): void => {
    marks.set(name, Date.now())
    emit('perf', 'mark', {
      name,
      detail: detail === undefined ? undefined : safeSerialize(detail, {redaction}),
    })
  }

  const measure = (
    name: string,
    startMarkOrTs: string | number,
    category: PerfMeasurePayload['category'] = 'custom',
    detail?: unknown,
  ): void => {
    const endTs = Date.now()
    const startTs =
      typeof startMarkOrTs === 'number'
        ? startMarkOrTs
        : (marks.get(startMarkOrTs) ?? endTs)
    const payload: PerfMeasurePayload = {
      name,
      startTs,
      endTs,
      durationMs: Math.max(0, endTs - startTs),
      category,
      detail: detail === undefined ? undefined : safeSerialize(detail, {redaction}),
    }
    emit('perf', 'measure', payload)
  }

  const client: DevToolsClient = {
    isEnabled: true,
    sessionId,
    deviceId,
    redaction,
    start: () => {
      if (isStarted) return
      isStarted = true
      transport.start()

      if (options.captureNetwork !== false) {
        cleanups.push(
          installNetworkInterceptor({
            emit: (type, payload) => emit('network', type, payload),
            redaction,
            maxBodySize: options.maxBodySize ?? 64 * 1024,
            shouldIgnoreUrl,
          }),
        )
      }

      if (options.captureConsole !== false || options.captureErrors !== false) {
        cleanups.push(
          installConsoleInterceptor({
            emit: (payload) => emit('logs', 'entry', payload),
            redaction,
            captureConsole: options.captureConsole !== false,
            captureErrors: options.captureErrors !== false,
          }),
        )
      }

      if (options.captureFps !== false) {
        cleanups.push(
          installFpsMonitor({
            emitFps: (sample) => emit('perf', 'fps.sample', sample),
            sampleIntervalMs: options.fpsSampleIntervalMs ?? 1000,
          }),
        )
      }
    },
    stop: () => {
      if (!isStarted) return
      isStarted = false
      while (cleanups.length > 0) {
        const fn = cleanups.pop()
        fn?.()
      }
      transport.stop()
    },
    emit,
    log: (level, tag, ...args) => {
      emit('logs', 'entry', {
        level,
        tag,
        message: args
          .map((a) => (typeof a === 'string' ? a : JSON.stringify(safeSerialize(a, {redaction}))))
          .join(' '),
        args: args.map((a) => safeSerialize(a, {maxDepth: 5, redaction})),
      })
    },
    mark,
    measure,
    recordRender: (id, phase, actualDuration, baseDuration) => {
      const now = Date.now()
      emit('perf', 'measure', {
        name: id,
        startTs: now - actualDuration,
        endTs: now,
        durationMs: Math.round(actualDuration * 100) / 100,
        category: 'render',
        detail: {phase, baseDuration},
      })
    },
    setGraniteFlag: (next) => {
      isGranite = next
    },
    use: (plugin: DevToolsPlugin) => {
      const cleanup = plugin.install(client)
      return () => {
        cleanup?.()
      }
    },
    isConnected: () => transport.isConnected(),
  }

  return client
}
