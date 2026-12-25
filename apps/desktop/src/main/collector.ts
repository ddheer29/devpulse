import {networkInterfaces} from 'node:os'

import {
  DEFAULT_PORT,
  type DevToolsEnvelope,
  type SessionInfo,
  type WireMessage,
} from '@devpulse-tools/protocol'
import {WebSocketServer, type WebSocket} from 'ws'

export interface ConnectedSession {
  sessionId: string
  deviceId: string
  info: SessionInfo
  connectedAt: number
  lastSeenAt: number
  isConnected: boolean
}

export interface ServerStatus {
  isRunning: boolean
  port: number
  lanIps: string[]
  connectedCount: number
  error?: string
}

export interface CollectorCallbacks {
  onSessionUpdate: (session: ConnectedSession) => void
  onEvents: (events: DevToolsEnvelope[]) => void
  onStatusChange: (status: ServerStatus) => void
}

const getLanIps = (): string[] => {
  const ips: string[] = []
  const ifaces = networkInterfaces()
  for (const entries of Object.values(ifaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        ips.push(entry.address)
      }
    }
  }
  return ips
}

export class DevToolsCollector {
  private readonly _port: number
  private readonly _callbacks: CollectorCallbacks
  private readonly _sessions = new Map<string, ConnectedSession>()
  private readonly _socketSessionMap = new Map<WebSocket, string>()
  private _wss: WebSocketServer | null = null
  private _error?: string
  private _isStopping = false

  constructor(callbacks: CollectorCallbacks, port = DEFAULT_PORT) {
    this._port = port
    this._callbacks = callbacks
  }

  start(): void {
    if (this._wss) return
    this._isStopping = false
    try {
      this._wss = new WebSocketServer({host: '0.0.0.0', port: this._port})
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err)
      this._emitStatus()
      return
    }

    this._wss.on('listening', () => {
      this._error = undefined
      this._emitStatus()
    })

    this._wss.on('error', (err) => {
      this._error = err.message
      this._emitStatus()
    })

    this._wss.on('connection', (ws) => {
      ws.on('message', (raw) => {
        this._handleMessage(ws, raw.toString())
      })

      ws.on('close', () => {
        const sessionId = this._socketSessionMap.get(ws)
        this._socketSessionMap.delete(ws)
        if (this._isStopping) return
        if (sessionId) {
          const existing = this._sessions.get(sessionId)
          if (existing) {
            existing.isConnected = false
            existing.lastSeenAt = Date.now()
            this._callbacks.onSessionUpdate({...existing})
          }
        }
        this._emitStatus()
      })
    })
  }

  stop(): void {
    if (!this._wss) return
    this._isStopping = true
    const wss = this._wss
    this._wss = null
    for (const client of wss.clients) {
      client.close()
    }
    wss.close()
    this._socketSessionMap.clear()
  }

  getStatus(): ServerStatus {
    return {
      isRunning: Boolean(this._wss) && !this._error,
      port: this._port,
      lanIps: getLanIps(),
      connectedCount: this._socketSessionMap.size,
      error: this._error,
    }
  }

  private _emitStatus(): void {
    this._callbacks.onStatusChange(this.getStatus())
  }

  private _handleMessage(ws: WebSocket, raw: string): void {
    let msg: WireMessage
    try {
      msg = JSON.parse(raw) as WireMessage
    } catch {
      return
    }

    if (msg.kind === 'hello') {
      const now = Date.now()
      // Replace any stale session entry for the same deviceId (e.g. after Metro reload).
      for (const [prevId, prevSession] of this._sessions.entries()) {
        if (prevSession.deviceId === msg.deviceId && prevId !== msg.sessionId) {
          this._sessions.delete(prevId)
        }
      }
      const session: ConnectedSession = {
        sessionId: msg.sessionId,
        deviceId: msg.deviceId,
        info: msg.info,
        connectedAt: now,
        lastSeenAt: now,
        isConnected: true,
      }
      this._sessions.set(msg.sessionId, session)
      this._socketSessionMap.set(ws, msg.sessionId)
      this._callbacks.onSessionUpdate(session)
      this._emitStatus()
      return
    }

    if (msg.kind === 'batch' && Array.isArray(msg.events)) {
      const existing = this._sessions.get(msg.sessionId)
      if (existing) {
        existing.lastSeenAt = Date.now()
        existing.isConnected = true
        this._socketSessionMap.set(ws, msg.sessionId)
      }
      if (msg.events.length > 0) {
        this._callbacks.onEvents(msg.events)
      }
    }
  }
}
