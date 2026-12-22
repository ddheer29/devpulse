import React, {useMemo, useState} from 'react'

import type {StorePrefix} from '@granite-devtools/protocol'

import type {
  IntentTraceRecord,
  ScreenConfigRecord,
  StoreChangeRecord,
} from '../store/useDevToolsStore'
import {formatDuration, formatTime} from '../utils/format'
import {JsonViewer} from './JsonViewer'

export interface GraniteTabProps {
  intentTraces: IntentTraceRecord[]
  storeChanges: StoreChangeRecord[]
  storeSnapshots: Record<StorePrefix, Record<string, unknown>>
  screenConfigs: ScreenConfigRecord[]
}

type GraniteSubTab = 'intents' | 'stores' | 'screens'

export const GraniteTab = ({
  intentTraces,
  storeChanges,
  storeSnapshots,
  screenConfigs,
}: GraniteTabProps) => {
  const [subTab, setSubTab] = useState<GraniteSubTab>('intents')
  const [activeStore, setActiveStore] = useState<StorePrefix>('ls')
  const [selectedScreenRoute, setSelectedScreenRoute] = useState<string | null>(null)

  const groupedTraces = useMemo(() => {
    const map = new Map<string, IntentTraceRecord[]>()
    for (const tr of intentTraces) {
      const list = map.get(tr.traceId) ?? []
      list.push(tr)
      map.set(tr.traceId, list)
    }
    return Array.from(map.entries()).reverse()
  }, [intentTraces])

  const filteredChanges = useMemo(
    () => storeChanges.filter((c) => c.store === activeStore).reverse(),
    [storeChanges, activeStore],
  )

  const selectedScreen = useMemo(
    () =>
      screenConfigs.find((s) => s.route === selectedScreenRoute) ??
      screenConfigs[0] ??
      null,
    [screenConfigs, selectedScreenRoute],
  )

  return (
    <div className="panel-shell">
      <div className="toolbar">
        <div className="pill-group">
          <button
            type="button"
            className={`subtab-pill ${subTab === 'intents' ? 'is-active' : ''}`}
            onClick={() => setSubTab('intents')}>
            Intent Engine ({groupedTraces.length})
          </button>
          <button
            type="button"
            className={`subtab-pill ${subTab === 'stores' ? 'is-active' : ''}`}
            onClick={() => setSubTab('stores')}>
            Stores ls/gs/ps ({storeChanges.length})
          </button>
          <button
            type="button"
            className={`subtab-pill ${subTab === 'screens' ? 'is-active' : ''}`}
            onClick={() => setSubTab('screens')}>
            Dynamic Screens ({screenConfigs.length})
          </button>
        </div>
        <span className="toolbar-meta">
          Shape-only safety enabled for sensitive Intent & store paths
        </span>
      </div>

      {subTab === 'intents' && (
        <div className="scroll-pane">
          {groupedTraces.length === 0 ? (
            <div className="empty-state">
              <div className="empty-title">No Intent traces yet</div>
              <div className="empty-sub">
                Wire <code>@granite-devtools/granite</code> into{' '}
                <code>IntentLogger.ts</code> to stream step-by-step execution traces.
              </div>
            </div>
          ) : (
            <div className="trace-list">
              {groupedTraces.map(([traceId, steps]) => {
                const head = steps[0]
                const tail = steps[steps.length - 1]
                return (
                  <div key={traceId} className="trace-card">
                    <div className="trace-header">
                      <span className="trace-id">{head.intentId ?? traceId}</span>
                      {head.screenRoute && (
                        <span className="log-tag">{head.screenRoute}</span>
                      )}
                      {head.trigger && (
                        <span className="badge badge-neutral">{head.trigger}</span>
                      )}
                      <span
                        className={`badge ${
                          tail.outcome === 'error'
                            ? 'badge-err'
                            : tail.outcome === 'blocked'
                              ? 'badge-warn'
                              : 'badge-ok'
                        }`}>
                        {tail.outcome ?? 'running'}
                      </span>
                      <span className="log-time" style={{marginLeft: 'auto'}}>
                        {formatTime(head.ts)}
                      </span>
                    </div>
                    <div className="trace-steps">
                      {steps.map((s) => (
                        <div key={s.id} className="trace-step">
                          <span className="step-phase">{s.phase}</span>
                          <span className="step-action">
                            {s.actionType ?? s.message ?? '—'}
                          </span>
                          {s.valueShape && (
                            <span className="shape-pill">{s.valueShape}</span>
                          )}
                          {s.errorSummary && (
                            <span className="err-pill">{s.errorSummary}</span>
                          )}
                          <span className="cell-mono" style={{marginLeft: 'auto'}}>
                            {formatDuration(s.durationMs)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'stores' && (
        <div className="split-pane">
          <div className="pane-list">
            <div className="store-switcher">
              {(['ls', 'gs', 'ps'] as StorePrefix[]).map((prefix) => (
                <button
                  key={prefix}
                  type="button"
                  className={`subtab ${activeStore === prefix ? 'is-active' : ''}`}
                  onClick={() => setActiveStore(prefix)}>
                  {prefix === 'ls'
                    ? 'Local (ls)'
                    : prefix === 'gs'
                      ? 'Global (gs)'
                      : 'Persistent (ps)'}
                </button>
              ))}
            </div>
            <div className="detail-body">
              <div className="kv-title">Current Live Tree ({activeStore})</div>
              <JsonViewer value={storeSnapshots[activeStore]} />
            </div>
          </div>

          <div className="pane-detail">
            <div className="detail-header">
              <div className="kv-title" style={{marginBottom: 0}}>
                Change History ({filteredChanges.length})
              </div>
            </div>
            <div className="detail-body stack-gap">
              {filteredChanges.length === 0 ? (
                <div className="empty-inline">No mutations recorded for {activeStore}.</div>
              ) : (
                filteredChanges.map((c) => (
                  <div key={c.id} className="diff-card">
                    <div className="diff-header">
                      <span className="diff-path">{c.path}</span>
                      <span className="badge badge-neutral">v{c.version}</span>
                      <span className="badge badge-neutral">{c.operation}</span>
                      {c.isRedacted && (
                        <span className="badge badge-warn">shape-only</span>
                      )}
                      <span className="log-time" style={{marginLeft: 'auto'}}>
                        {formatTime(c.ts)}
                      </span>
                    </div>
                    {c.isRedacted ? (
                      <div className="diff-shapes">
                        <span>{c.previousShape ?? 'undefined'}</span>
                        <span> → </span>
                        <span>{c.nextShape ?? 'unknown'}</span>
                      </div>
                    ) : (
                      <div className="diff-values">
                        <div className="diff-col">
                          <div className="metric-label">Before</div>
                          <JsonViewer value={c.previousValue} />
                        </div>
                        <div className="diff-col">
                          <div className="metric-label">After</div>
                          <JsonViewer value={c.nextValue} />
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'screens' && (
        <div className="split-pane">
          <div className="pane-list">
            {screenConfigs.length === 0 ? (
              <div className="empty-state">
                <div className="empty-title">No DynamicScreen configs yet</div>
                <div className="empty-sub">
                  Call <code>graniteDevTools.recordScreenConfig(...)</code> when a screen
                  mounts to inspect its JSON tree and mount timing.
                </div>
              </div>
            ) : (
              <div className="screen-list">
                {screenConfigs.map((screen) => (
                  <button
                    key={`${screen.sessionId}:${screen.route}`}
                    type="button"
                    className={`screen-card ${
                      selectedScreen?.route === screen.route ? 'is-selected' : ''
                    }`}
                    onClick={() => setSelectedScreenRoute(screen.route)}>
                    <div className="screen-card-top">
                      <span className="screen-route">{screen.route}</span>
                      <span className="cell-mono">
                        {formatDuration(screen.mountDurationMs)}
                      </span>
                    </div>
                    <div className="screen-card-meta">
                      <span>{screen.componentCount} components</span>
                      <span>{screen.overlayCount} overlays</span>
                      {screen.hasActionFlows && (
                        <span className="badge badge-neutral">actionflows</span>
                      )}
                      {screen.hasOnLoad && (
                        <span className="badge badge-neutral">onLoad</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pane-detail">
            {!selectedScreen ? (
              <div className="empty-state">
                <div className="empty-title">Select a screen</div>
              </div>
            ) : (
              <div className="detail-container">
                <div className="detail-header">
                  <div className="detail-title-row">
                    <span className="trace-id">{selectedScreen.route}</span>
                    {selectedScreen.title && (
                      <span className="log-tag">{selectedScreen.title}</span>
                    )}
                    <span className="cell-mono" style={{marginLeft: 'auto'}}>
                      Mounted in {formatDuration(selectedScreen.mountDurationMs)}
                    </span>
                  </div>
                </div>
                <div className="detail-body">
                  <JsonViewer
                    value={selectedScreen.config ?? selectedScreen}
                    label="Screen Config JSON"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
