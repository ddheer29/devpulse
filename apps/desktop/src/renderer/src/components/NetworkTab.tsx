import React, {useMemo, useState} from 'react'

import {
  buildCurlCommand,
  type NetworkEntry,
} from '@devpulse-tools/protocol'

import devPulseLogo from '../assets/devpulse-icon.svg'
import {
  copyToClipboard,
  formatBytes,
  formatDuration,
  formatTime,
  splitUrl,
} from '../utils/format'
import {JsonViewer} from './JsonViewer'

export interface NetworkTabProps {
  entries: NetworkEntry[]
  searchRef: React.RefObject<HTMLInputElement | null>
}

type DetailTab = 'response' | 'request' | 'headers' | 'timing'

const getStatusClass = (entry: NetworkEntry): string => {
  if (entry.state === 'pending') return 'badge-pending'
  if (entry.state === 'aborted') return 'badge-warn'
  if (entry.state === 'error' || (entry.status ?? 0) >= 400) return 'badge-err'
  if ((entry.status ?? 0) >= 300) return 'badge-warn'
  return 'badge-ok'
}

export const NetworkTab = ({entries, searchRef}: NetworkTabProps) => {
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<DetailTab>('response')
  const [copiedCurl, setCopiedCurl] = useState(false)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return entries.filter((e) => {
      if (methodFilter !== 'ALL' && e.method !== methodFilter) return false
      if (statusFilter === 'OK' && (e.state !== 'success' || (e.status ?? 0) >= 400)) {
        return false
      }
      if (statusFilter === 'ERR' && e.state !== 'error' && (e.status ?? 0) < 400) {
        return false
      }
      if (statusFilter === 'PENDING' && e.state !== 'pending') return false
      if (q && !e.url.toLowerCase().includes(q) && !e.method.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [entries, search, methodFilter, statusFilter])

  const selected = useMemo(
    () =>
      filtered.find((e) => e.requestId === selectedId) ??
      entries.find((e) => e.requestId === selectedId) ??
      null,
    [filtered, entries, selectedId],
  )

  const handleCopyCurl = async () => {
    if (!selected) return
    await copyToClipboard(buildCurlCommand(selected))
    setCopiedCurl(true)
    setTimeout(() => setCopiedCurl(false), 1500)
  }

  return (
    <div className="panel-shell">
      <div className="toolbar">
        <input
          ref={searchRef}
          className="search-input"
          type="text"
          placeholder="Filter URL or method... (Cmd/Ctrl+K)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="filter-select"
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}>
          <option value="ALL">All methods</option>
          <option value="GET">GET</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
          <option value="PATCH">PATCH</option>
          <option value="DELETE">DELETE</option>
        </select>
        <select
          className="filter-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All statuses</option>
          <option value="OK">2xx / 3xx</option>
          <option value="ERR">4xx / 5xx / Error</option>
          <option value="PENDING">Pending</option>
        </select>
        <span className="toolbar-meta">
          {filtered.length} / {entries.length} requests
        </span>
      </div>

      <div className="split-pane">
        <div className="pane-list">
          {filtered.length === 0 ? (
            <div className="empty-state">
              <img src={devPulseLogo} alt="DevPulse" className="empty-logo" />
              <div className="empty-title">No API calls captured yet</div>
              <div className="empty-sub">
                Connect your React Native app to port 9091 (run{' '}
                <code>adb reverse tcp:9091 tcp:9091</code> for Android) to start
                capturing requests.
              </div>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{width: 72}}>Method</th>
                  <th style={{width: 68}}>Status</th>
                  <th>Endpoint</th>
                  <th style={{width: 84, textAlign: 'right'}}>Time</th>
                  <th style={{width: 76, textAlign: 'right'}}>Size</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => {
                  const {host, path} = splitUrl(entry.url)
                  const isSelected = selected?.requestId === entry.requestId
                  return (
                    <tr
                      key={entry.requestId}
                      className={`data-row ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setSelectedId(entry.requestId)}>
                      <td>
                        <span className={`method-tag method-${entry.method.toLowerCase()}`}>
                          {entry.method}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${getStatusClass(entry)}`}>
                          {entry.status ?? (entry.state === 'pending' ? '…' : entry.state === 'aborted' ? 'ABT' : 'ERR')}
                        </span>
                      </td>
                      <td className="cell-ellipsis" title={entry.url}>
                        <span className="url-path">{path}</span>
                        {host && <span className="url-host"> {host}</span>}
                      </td>
                      <td className="cell-mono cell-right">
                        {formatDuration(entry.durationMs)}
                      </td>
                      <td className="cell-mono cell-right">
                        {formatBytes(entry.responseBodySize)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="pane-detail">
          {!selected ? (
            <div className="empty-state">
              <div className="empty-title">Select a request</div>
              <div className="empty-sub">
                Inspect headers, payloads, timing breakdown, and copy as cURL.
              </div>
            </div>
          ) : (
            <div className="detail-container">
              <div className="detail-header">
                <div className="detail-title-row">
                  <span className={`method-tag method-${selected.method.toLowerCase()}`}>
                    {selected.method}
                  </span>
                  <span className={`badge ${getStatusClass(selected)}`}>
                    {selected.status ?? selected.state.toUpperCase()}
                    {selected.statusText ? ` ${selected.statusText}` : ''}
                  </span>
                  <span className="detail-time">{formatTime(selected.startedAt)}</span>
                  <button
                    type="button"
                    className="btn btn-primary-ghost"
                    style={{marginLeft: 'auto'}}
                    onClick={handleCopyCurl}>
                    {copiedCurl ? 'Copied cURL!' : 'Copy as cURL'}
                  </button>
                </div>
                <div className="detail-url">{selected.url}</div>
              </div>

              <div className="subtabs">
                {(['response', 'request', 'headers', 'timing'] as DetailTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    className={`subtab ${detailTab === tab ? 'is-active' : ''}`}
                    onClick={() => setDetailTab(tab)}>
                    {tab[0].toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>

              <div className="detail-body">
                {detailTab === 'response' && (
                  selected.errorMessage ? (
                    <div className="error-box">{selected.errorMessage}</div>
                  ) : (
                    <JsonViewer
                      value={selected.responseBody}
                      label={
                        selected.isTruncated
                          ? `Response (${formatBytes(selected.responseBodySize)} · truncated)`
                          : `Response (${formatBytes(selected.responseBodySize)})`
                      }
                    />
                  )
                )}

                {detailTab === 'request' && (
                  <JsonViewer
                    value={selected.requestBody}
                    label={`Request Body (${formatBytes(selected.requestBodySize)})`}
                  />
                )}

                {detailTab === 'headers' && (
                  <div className="stack-gap">
                    <div className="kv-section">
                      <div className="kv-title">Request Headers</div>
                      <KvTable data={selected.requestHeaders} />
                    </div>
                    <div className="kv-section">
                      <div className="kv-title">Response Headers</div>
                      <KvTable data={selected.responseHeaders ?? {}} />
                    </div>
                  </div>
                )}

                {detailTab === 'timing' && (
                  <div className="stack-gap">
                    <div className="metric-grid">
                      <div className="metric-card">
                        <div className="metric-label">Total Duration</div>
                        <div className="metric-value">
                          {formatDuration(selected.durationMs)}
                        </div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">TTFB</div>
                        <div className="metric-value">
                          {formatDuration(selected.ttfbMs)}
                        </div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">Download</div>
                        <div className="metric-value">
                          {selected.durationMs !== undefined &&
                          selected.ttfbMs !== undefined
                            ? formatDuration(
                                Math.max(0, selected.durationMs - selected.ttfbMs),
                              )
                            : '—'}
                        </div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">Source</div>
                        <div className="metric-value">{selected.source.toUpperCase()}</div>
                      </div>
                    </div>

                    {selected.durationMs !== undefined && (
                      <div className="waterfall-card">
                        <div className="kv-title">Phase Breakdown</div>
                        <div className="waterfall-track">
                          <div
                            className="waterfall-seg seg-ttfb"
                            style={{
                              width: `${
                                selected.ttfbMs
                                  ? Math.min(
                                      100,
                                      (selected.ttfbMs / Math.max(1, selected.durationMs)) *
                                        100,
                                    )
                                  : 75
                              }%`,
                            }}
                          />
                          <div
                            className="waterfall-seg seg-dl"
                            style={{
                              width: `${
                                selected.ttfbMs
                                  ? Math.max(
                                      0,
                                      100 -
                                        (selected.ttfbMs /
                                          Math.max(1, selected.durationMs)) *
                                          100,
                                    )
                                  : 25
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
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

const KvTable = ({data}: {data: Record<string, string>}) => {
  const entries = Object.entries(data)
  if (entries.length === 0) return <div className="empty-inline">None</div>
  return (
    <div className="kv-table">
      {entries.map(([k, v]) => (
        <div key={k} className="kv-row">
          <div className="kv-key">{k}</div>
          <div className={`kv-val ${v === '[REDACTED]' ? 'jv-redacted' : ''}`}>{v}</div>
        </div>
      ))}
    </div>
  )
}
