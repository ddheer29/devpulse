import React from 'react'

import type {ConnectedSession, ServerStatus} from '../../../main/collector'
import graniteLogo from '../assets/granite-logo.png'

export type ActiveTab = 'network' | 'logs' | 'performance' | 'granite'

export interface TopBarProps {
  status: ServerStatus
  sessions: ConnectedSession[]
  activeSessionId: string
  onSelectSession: (sessionId: string) => void
  isPaused: boolean
  onTogglePause: () => void
  onAdbReverse: () => void
  onExport: () => void
  onImport: () => void
  onClear: () => void
  toastMessage?: string
}

export const TopBar = ({
  status,
  sessions,
  activeSessionId,
  onSelectSession,
  isPaused,
  onTogglePause,
  onAdbReverse,
  onExport,
  onImport,
  onClear,
  toastMessage,
}: TopBarProps) => {
  const lanHint = status.lanIps[0] ? `${status.lanIps[0]}:${status.port}` : `localhost:${status.port}`

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <img src={graniteLogo} alt="Granite" className="brand-logo" />
          <span className="brand-name">Granite DevTools</span>
        </div>

        <div
          className={`status-pill ${status.isRunning ? 'status-on' : 'status-off'}`}
          title={`WebSocket collector listening on ws://0.0.0.0:${status.port}`}>
          <span className="status-indicator" />
          <span>{status.isRunning ? `ws://${lanHint}` : 'Offline'}</span>
        </div>

        <select
          className="session-select"
          value={activeSessionId}
          onChange={(e) => onSelectSession(e.target.value)}
          aria-label="Active device session">
          <option value="all">
            All devices ({sessions.length})
          </option>
          {sessions.map((s) => (
            <option key={s.deviceId} value={s.deviceId}>
              {s.isConnected ? '● ' : '○ '}
              {s.info.appName} · {s.info.deviceName ?? s.deviceId} ({s.info.platform})
            </option>
          ))}
        </select>
      </div>

      <div className="topbar-right">
        {toastMessage && <span className="topbar-toast">{toastMessage}</span>}

        <button type="button" className="btn btn-ghost" onClick={onAdbReverse}>
          adb reverse
        </button>
        <button type="button" className="btn btn-ghost" onClick={onImport}>
          Import
        </button>
        <button type="button" className="btn btn-ghost" onClick={onExport}>
          Export
        </button>
        <button
          type="button"
          className={`btn ${isPaused ? 'btn-warn' : 'btn-ghost'}`}
          onClick={onTogglePause}>
          {isPaused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" className="btn btn-danger-ghost" onClick={onClear}>
          Clear
        </button>
      </div>
    </header>
  )
}
