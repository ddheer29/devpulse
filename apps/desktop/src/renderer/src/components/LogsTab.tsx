import React, {useMemo, useState} from 'react'

import type {LogLevel} from '@granite-devtools/protocol'

import type {LogRecord} from '../store/useDevToolsStore'
import {copyToClipboard, formatTime} from '../utils/format'
import {JsonViewer} from './JsonViewer'

export interface LogsTabProps {
  logs: LogRecord[]
  searchRef: React.RefObject<HTMLInputElement | null>
}

const ALL_LEVELS: LogLevel[] = ['debug', 'log', 'info', 'warn', 'error', 'fatal']

export const LogsTab = ({logs, searchRef}: LogsTabProps) => {
  const [search, setSearch] = useState('')
  const [enabledLevels, setEnabledLevels] = useState<Set<LogLevel>>(
    () => new Set(ALL_LEVELS),
  )
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const toggleLevel = (level: LogLevel) => {
    setEnabledLevels((prev) => {
      const next = new Set(prev)
      if (next.has(level)) next.delete(level)
      else next.add(level)
      return next
    })
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return logs.filter((entry) => {
      if (!enabledLevels.has(entry.level)) return false
      if (!q) return true
      return (
        entry.message.toLowerCase().includes(q) ||
        (entry.tag ?? '').toLowerCase().includes(q) ||
        (entry.stack ?? '').toLowerCase().includes(q)
      )
    })
  }, [logs, enabledLevels, search])

  const selected = useMemo(
    () => filtered.find((l) => l.id === selectedId) ?? null,
    [filtered, selectedId],
  )

  return (
    <div className="panel-shell">
      <div className="toolbar">
        <input
          ref={searchRef}
          className="search-input"
          type="text"
          placeholder="Search logs, tags, stack traces... (Cmd/Ctrl+K)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="pill-group">
          {ALL_LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              className={`level-pill level-${level} ${
                enabledLevels.has(level) ? 'is-on' : 'is-off'
              }`}
              onClick={() => toggleLevel(level)}>
              {level}
            </button>
          ))}
        </div>
        <span className="toolbar-meta">
          {filtered.length} / {logs.length}
        </span>
      </div>

      <div className="split-pane">
        <div className="pane-list">
          {filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-title">No logs yet</div>
              <div className="empty-sub">
                All `console.*` arguments, unhandled errors, and promise rejections
                appear here intact.
              </div>
            </div>
          ) : (
            <div className="log-list">
              {filtered.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={`log-row log-row-${entry.level} ${
                    selected?.id === entry.id ? 'is-selected' : ''
                  }`}
                  onClick={() => setSelectedId(entry.id)}>
                  <span className="log-time">{formatTime(entry.ts)}</span>
                  <span className={`level-badge level-${entry.level}`}>
                    {entry.level.toUpperCase()}
                  </span>
                  {entry.tag && <span className="log-tag">{entry.tag}</span>}
                  {entry.isUnhandled && <span className="badge badge-err">CRASH</span>}
                  <span className="log-msg">{entry.message}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pane-detail">
          {!selected ? (
            <div className="empty-state">
              <div className="empty-title">Select a log entry</div>
              <div className="empty-sub">
                Inspect every argument object and full stack trace.
              </div>
            </div>
          ) : (
            <div className="detail-container">
              <div className="detail-header">
                <div className="detail-title-row">
                  <span className={`level-badge level-${selected.level}`}>
                    {selected.level.toUpperCase()}
                  </span>
                  {selected.tag && <span className="log-tag">{selected.tag}</span>}
                  <span className="detail-time">{formatTime(selected.ts)}</span>
                  <button
                    type="button"
                    className="btn btn-primary-ghost"
                    style={{marginLeft: 'auto'}}
                    onClick={() =>
                      void copyToClipboard(
                        JSON.stringify(
                          {
                            level: selected.level,
                            tag: selected.tag,
                            message: selected.message,
                            args: selected.args,
                            stack: selected.stack,
                          },
                          null,
                          2,
                        ),
                      )
                    }>
                    Copy JSON
                  </button>
                </div>
                <div className="detail-url">{selected.message}</div>
              </div>

              <div className="detail-body stack-gap">
                <div>
                  <div className="kv-title">Arguments ({selected.args.length})</div>
                  <JsonViewer value={selected.args} />
                </div>
                {selected.stack && (
                  <div>
                    <div className="kv-title">Stack Trace</div>
                    <pre className="code-block error-stack">{selected.stack}</pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
