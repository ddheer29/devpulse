export const PROTOCOL_VERSION = 1
export const DEFAULT_PORT = 9091

export type EventChannel = 'session' | 'network' | 'logs' | 'perf' | 'granite'

export type LogLevel = 'debug' | 'log' | 'info' | 'warn' | 'error' | 'fatal'

export type StorePrefix = 'ls' | 'gs' | 'ps'

export interface DevToolsEnvelope<
  C extends EventChannel = EventChannel,
  T extends string = string,
  P = unknown,
> {
  v: typeof PROTOCOL_VERSION
  sessionId: string
  deviceId: string
  seq: number
  ts: number
  channel: C
  type: T
  payload: P
}

export interface ClientBatchMessage {
  kind: 'batch'
  v: typeof PROTOCOL_VERSION
  sessionId: string
  deviceId: string
  events: DevToolsEnvelope[]
}

export interface ClientHelloMessage {
  kind: 'hello'
  v: typeof PROTOCOL_VERSION
  sessionId: string
  deviceId: string
  info: SessionInfo
}

export interface ServerCommandMessage {
  kind: 'command'
  command: 'ping' | 'clear' | 'setRedaction' | 'requestSnapshot'
  payload?: unknown
}

export type WireMessage = ClientHelloMessage | ClientBatchMessage

export interface SessionInfo {
  appName: string
  appVersion?: string
  platform: 'ios' | 'android' | 'web' | 'unknown'
  osVersion?: string
  deviceName?: string
  isEmulator?: boolean
  isDev: boolean
  isGranite: boolean
  startedAt: number
}

export interface NetworkRequestStartPayload {
  requestId: string
  source: 'fetch' | 'xhr' | 'granite' | 'custom'
  method: string
  url: string
  headers: Record<string, string>
  body?: unknown
  bodySize?: number
  startedAt: number
}

export interface NetworkRequestEndPayload {
  requestId: string
  status: number
  statusText?: string
  headers: Record<string, string>
  body?: unknown
  bodySize?: number
  durationMs: number
  endedAt: number
  ttfbMs?: number
  isTruncated?: boolean
}

export interface NetworkRequestErrorPayload {
  requestId: string
  errorName?: string
  message: string
  durationMs: number
  endedAt: number
  isAborted?: boolean
}

export interface NetworkEntry {
  requestId: string
  sessionId: string
  deviceId: string
  source: NetworkRequestStartPayload['source']
  method: string
  url: string
  requestHeaders: Record<string, string>
  requestBody?: unknown
  requestBodySize?: number
  status?: number
  statusText?: string
  responseHeaders?: Record<string, string>
  responseBody?: unknown
  responseBodySize?: number
  startedAt: number
  endedAt?: number
  durationMs?: number
  ttfbMs?: number
  state: 'pending' | 'success' | 'error' | 'aborted'
  errorMessage?: string
  isTruncated?: boolean
}

export interface LogEntryPayload {
  level: LogLevel
  tag?: string
  message: string
  args: unknown[]
  stack?: string
  isUnhandled?: boolean
}

export interface FpsSamplePayload {
  fps: number
  frameCount: number
  droppedFrames: number
  worstFrameMs: number
  windowMs: number
}

export interface PerfMarkPayload {
  name: string
  detail?: unknown
}

export interface PerfMeasurePayload {
  name: string
  durationMs: number
  startTs: number
  endTs: number
  category?: 'screen' | 'render' | 'api' | 'intent' | 'startup' | 'custom'
  detail?: unknown
}

export interface IntentTracePayload {
  traceId: string
  intentId?: string
  trigger?: string
  screenRoute?: string
  phase: 'start' | 'action.start' | 'action.end' | 'action.error' | 'end' | 'warn'
  actionType?: string
  outcome?: 'ok' | 'error' | 'skipped' | 'blocked'
  durationMs?: number
  valueShape?: string
  errorSummary?: string
  message?: string
  meta?: Record<string, unknown>
}

export interface StoreChangePayload {
  store: StorePrefix
  operation: 'write' | 'merge' | 'snapshot'
  path: string
  version: number
  screenRoute?: string
  isSuccess: boolean
  reason?: string
  previousShape?: string
  nextShape?: string
  previousValue?: unknown
  nextValue?: unknown
  isRedacted?: boolean
}

export interface ScreenConfigPayload {
  route: string
  title?: string
  componentCount: number
  hasActionFlows: boolean
  hasOnLoad: boolean
  overlayCount: number
  mountDurationMs?: number
  config?: unknown
}

export type NetworkEvent =
  | DevToolsEnvelope<'network', 'request.start', NetworkRequestStartPayload>
  | DevToolsEnvelope<'network', 'request.end', NetworkRequestEndPayload>
  | DevToolsEnvelope<'network', 'request.error', NetworkRequestErrorPayload>

export type LogEvent = DevToolsEnvelope<'logs', 'entry', LogEntryPayload>

export type PerfEvent =
  | DevToolsEnvelope<'perf', 'fps.sample', FpsSamplePayload>
  | DevToolsEnvelope<'perf', 'mark', PerfMarkPayload>
  | DevToolsEnvelope<'perf', 'measure', PerfMeasurePayload>

export type GraniteEvent =
  | DevToolsEnvelope<'granite', 'intent.trace', IntentTracePayload>
  | DevToolsEnvelope<'granite', 'store.change', StoreChangePayload>
  | DevToolsEnvelope<'granite', 'screen.config', ScreenConfigPayload>

export type AnyDevToolsEvent =
  | NetworkEvent
  | LogEvent
  | PerfEvent
  | GraniteEvent
  | DevToolsEnvelope<'session', 'hello', SessionInfo>
