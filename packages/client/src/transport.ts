import {
  DEFAULT_PORT,
  PROTOCOL_VERSION,
  type ClientBatchMessage,
  type ClientHelloMessage,
  type DevToolsEnvelope,
  type ServerCommandMessage,
  type SessionInfo,
} from '@granite-devtools/protocol'

import {RingBuffer} from './ringBuffer'

export interface TransportOptions {
  host: string
  port: number
  sessionId: string
  deviceId: string
  maxBufferSize: number
  flushIntervalMs: number
  getSessionInfo: () => SessionInfo
  ignoreUrl: (url: string) => boolean
  onCommand?: (command: string, payload?: unknown) => void
}

const MAX_RECONNECT_DELAY_MS = 8000
const INITIAL_RECONNECT_DELAY_MS = 1000
const MAX_BATCH_SIZE = 50

export class WebSocketTransport {
  private readonly _opts: TransportOptions
  private readonly _buffer: RingBuffer<DevToolsEnvelope>
  private _socket: WebSocket | null = null
  private _isRunning = false
  private _isOpen = false
  private _flushTimer: ReturnType<typeof setInterval> | null = null
  private _reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private _reconnectDelay = INITIAL_RECONNECT_DELAY_MS

  constructor(opts: TransportOptions) {
    this._opts = opts
    this._buffer = new RingBuffer<DevToolsEnvelope>(opts.maxBufferSize)
  }

  start(): void {
    if (this._isRunning) return
    this._isRunning = true
    this._connect()
    this._flushTimer = setInterval(() => this.flush(), this._opts.flushIntervalMs)
  }

  stop(): void {
    this._isRunning = false
    this._isOpen = false
    if (this._flushTimer) {
      clearInterval(this._flushTimer)
      this._flushTimer = null
    }
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer)
      this._reconnectTimer = null
    }
    if (this._socket) {
      try {
        this._socket.close()
      } catch {
        // Ignore close errors during teardown.
      }
      this._socket = null
    }
  }

  enqueue(event: DevToolsEnvelope): void {
    if (!this._isRunning) return
    this._buffer.push(event)
  }

  isConnected(): boolean {
    return this._isOpen
  }

  flush(): void {
    if (!this._isOpen || !this._socket || this._buffer.size === 0) return
    while (this._buffer.size > 0 && this._socket.readyState === 1) {
      const events = this._buffer.drain(MAX_BATCH_SIZE)
      const msg: ClientBatchMessage = {
        kind: 'batch',
        v: PROTOCOL_VERSION,
        sessionId: this._opts.sessionId,
        deviceId: this._opts.deviceId,
        events,
      }
      try {
        this._socket.send(JSON.stringify(msg))
      } catch {
        break
      }
    }
  }

  private _connect(): void {
    if (!this._isRunning || typeof WebSocket === 'undefined') return
    const url = `ws://${this._opts.host}:${this._opts.port}`

    let socket: WebSocket
    try {
      socket = new WebSocket(url)
    } catch {
      this._scheduleReconnect()
      return
    }

    this._socket = socket

    socket.onopen = () => {
      this._isOpen = true
      this._reconnectDelay = INITIAL_RECONNECT_DELAY_MS
      const hello: ClientHelloMessage = {
        kind: 'hello',
        v: PROTOCOL_VERSION,
        sessionId: this._opts.sessionId,
        deviceId: this._opts.deviceId,
        info: this._opts.getSessionInfo(),
      }
      try {
        socket.send(JSON.stringify(hello))
      } catch {
        // Will retry on reconnect.
      }
      this.flush()
    }

    socket.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as ServerCommandMessage
        if (parsed?.kind === 'command') {
          this._opts.onCommand?.(parsed.command, parsed.payload)
        }
      } catch {
        // Ignore malformed server messages.
      }
    }

    socket.onerror = () => {
      // onclose handles reconnect.
    }

    socket.onclose = () => {
      this._isOpen = false
      this._socket = null
      if (this._isRunning) {
        this._scheduleReconnect()
      }
    }
  }

  private _scheduleReconnect(): void {
    if (this._reconnectTimer || !this._isRunning) return
    const delay = this._reconnectDelay
    this._reconnectDelay = Math.min(
      this._reconnectDelay * 2,
      MAX_RECONNECT_DELAY_MS,
    )
    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null
      this._connect()
    }, delay)
  }
}

export const resolveDefaultHost = (): string => {
  return 'localhost'
}

export const resolveDefaultPort = (): number => DEFAULT_PORT
