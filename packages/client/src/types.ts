import type {
  EventChannel,
  PerfMeasurePayload,
  RedactionOptions,
  SessionInfo,
} from '@devpulse-tools/protocol'

export interface DevToolsClientOptions {
  appName: string
  appVersion?: string
  platform?: SessionInfo['platform']
  osVersion?: string
  deviceName?: string
  isEmulator?: boolean
  /**
   * Defaults to `typeof __DEV__ !== 'undefined' && __DEV__`.
   * Set explicitly for QA/staging opt-in builds.
   */
  isEnabled?: boolean
  hasAdapter?: boolean
  host?: string
  port?: number
  maxBufferSize?: number
  flushIntervalMs?: number
  maxBodySize?: number
  redaction?: RedactionOptions
  captureNetwork?: boolean
  captureConsole?: boolean
  captureErrors?: boolean
  captureFps?: boolean
  fpsSampleIntervalMs?: number
  /**
   * Optional URL substrings to ignore (e.g. Metro symbolication).
   */
  ignoreUrls?: Array<string | RegExp>
  onCommand?: (command: string, payload?: unknown) => void
}

export interface DevToolsClient {
  readonly isEnabled: boolean
  readonly sessionId: string
  readonly deviceId: string
  readonly redaction: RedactionOptions
  start: () => void
  stop: () => void
  emit: <C extends EventChannel, P>(
    channel: C,
    type: string,
    payload: P,
  ) => void
  log: (level: 'debug' | 'log' | 'info' | 'warn' | 'error', tag: string, ...args: unknown[]) => void
  mark: (name: string, detail?: unknown) => void
  measure: (
    name: string,
    startMarkOrTs: string | number,
    category?: PerfMeasurePayload['category'],
    detail?: unknown,
  ) => void
  recordRender: (
    id: string,
    phase: 'mount' | 'update' | 'nested-update',
    actualDuration: number,
    baseDuration?: number,
  ) => void
  setAdapterFlag: (hasAdapter: boolean) => void
  use: (plugin: DevToolsPlugin) => () => void
  isConnected: () => boolean
}

export interface DevToolsPlugin {
  name: string
  install: (client: DevToolsClient) => void | (() => void)
}
