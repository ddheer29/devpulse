import React, {useMemo, useState} from 'react'

import type {
  FpsRecord,
  MarkRecord,
  MeasureRecord,
} from '../store/useDevToolsStore'
import {formatDuration, formatTime} from '../utils/format'

export interface PerformanceTabProps {
  fpsSamples: FpsRecord[]
  measures: MeasureRecord[]
  marks: MarkRecord[]
}

const percentile = (values: number[], p: number): number => {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  return sorted[idx]
}

export const PerformanceTab = ({
  fpsSamples,
  measures,
  marks,
}: PerformanceTabProps) => {
  const [categoryFilter, setCategoryFilter] = useState('all')

  const stats = useMemo(() => {
    const fpsValues = fpsSamples.map((s) => s.fps)
    const avgFps =
      fpsValues.length > 0
        ? Math.round(fpsValues.reduce((a, b) => a + b, 0) / fpsValues.length)
        : 0
    const minFps = fpsValues.length > 0 ? Math.min(...fpsValues) : 0
    const totalDropped = fpsSamples.reduce((a, s) => a + s.droppedFrames, 0)
    const apiDurations = measures
      .filter((m) => m.category === 'api')
      .map((m) => m.durationMs)
    const p95Api = percentile(apiDurations, 95)
    const slowest =
      measures.length > 0
        ? Math.max(...measures.map((m) => m.durationMs))
        : 0
    return {avgFps, minFps, totalDropped, p95Api, slowest}
  }, [fpsSamples, measures])

  const filteredMeasures = useMemo(() => {
    const list =
      categoryFilter === 'all'
        ? measures
        : measures.filter((m) => m.category === categoryFilter)
    return [...list].sort((a, b) => b.durationMs - a.durationMs)
  }, [measures, categoryFilter])

  const maxDuration = useMemo(
    () => Math.max(1, ...filteredMeasures.map((m) => m.durationMs)),
    [filteredMeasures],
  )

  return (
    <div className="perf-shell">
      <div className="kpi-row">
        <div className="kpi-card">
          <div className="metric-label">Avg JS FPS</div>
          <div
            className={`kpi-value ${
              stats.avgFps === 0
                ? ''
                : stats.avgFps >= 55
                  ? 'txt-ok'
                  : stats.avgFps >= 40
                    ? 'txt-warn'
                    : 'txt-err'
            }`}>
            {stats.avgFps > 0 ? stats.avgFps : '—'}
          </div>
        </div>
        <div className="kpi-card">
          <div className="metric-label">Min JS FPS</div>
          <div className="kpi-value">{stats.minFps > 0 ? stats.minFps : '—'}</div>
        </div>
        <div className="kpi-card">
          <div className="metric-label">Dropped Frames</div>
          <div className={`kpi-value ${stats.totalDropped > 20 ? 'txt-warn' : ''}`}>
            {stats.totalDropped}
          </div>
        </div>
        <div className="kpi-card">
          <div className="metric-label">API P95 Latency</div>
          <div className="kpi-value">
            {stats.p95Api > 0 ? formatDuration(stats.p95Api) : '—'}
          </div>
        </div>
        <div className="kpi-card">
          <div className="metric-label">Slowest Measure</div>
          <div className="kpi-value">
            {stats.slowest > 0 ? formatDuration(stats.slowest) : '—'}
          </div>
        </div>
      </div>

      <section className="perf-card">
        <div className="perf-card-header">
          <span>JS Thread Frame Rate (FPS)</span>
          <span className="toolbar-meta">{fpsSamples.length} samples</span>
        </div>
        <FpsChart samples={fpsSamples} />
      </section>

      <section className="perf-card perf-grow">
        <div className="perf-card-header">
          <span>Timings & Waterfall</span>
          <div className="pill-group">
            {['all', 'api', 'screen', 'render', 'intent', 'custom'].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`subtab-pill ${categoryFilter === cat ? 'is-active' : ''}`}
                onClick={() => setCategoryFilter(cat)}>
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredMeasures.length === 0 ? (
          <div className="empty-inline">
            No performance measures recorded in this category yet.
          </div>
        ) : (
          <div className="measure-list">
            {filteredMeasures.map((m) => {
              const pct = Math.max(2, (m.durationMs / maxDuration) * 100)
              return (
                <div key={m.id} className="measure-row">
                  <span className={`cat-badge cat-${m.category ?? 'custom'}`}>
                    {m.category ?? 'custom'}
                  </span>
                  <span className="measure-name" title={m.name}>
                    {m.name}
                  </span>
                  <div className="measure-bar-track">
                    <div
                      className={`measure-bar-fill cat-bg-${m.category ?? 'custom'}`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                  <span className="cell-mono measure-dur">
                    {formatDuration(m.durationMs)}
                  </span>
                  <span className="log-time">{formatTime(m.ts)}</span>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {marks.length > 0 && (
        <section className="perf-card">
          <div className="perf-card-header">
            <span>Custom Marks</span>
            <span className="toolbar-meta">{marks.length}</span>
          </div>
          <div className="mark-list">
            {marks.slice(-10).reverse().map((m) => (
              <div key={m.id} className="mark-chip">
                <span className="mark-name">{m.name}</span>
                <span className="log-time">{formatTime(m.ts)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

const FpsChart = ({samples}: {samples: FpsRecord[]}) => {
  if (samples.length === 0) {
    return (
      <div className="empty-inline">
        Waiting for FPS samples from requestAnimationFrame monitor...
      </div>
    )
  }

  const width = 920
  const height = 160
  const padX = 28
  const padY = 14
  const plotW = width - padX * 2
  const plotH = height - padY * 2

  const points = samples.map((s, i) => {
    const x =
      samples.length === 1
        ? padX + plotW / 2
        : padX + (i / (samples.length - 1)) * plotW
    const y = padY + plotH - (Math.min(60, Math.max(0, s.fps)) / 60) * plotH
    return {x, y, s}
  })

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ')

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="fps-svg" role="img" aria-label="FPS chart">
      <defs>
        <linearGradient id="fpsFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[60, 45, 30, 0].map((v) => {
        const y = padY + plotH - (v / 60) * plotH
        return (
          <g key={v}>
            <line
              x1={padX}
              y1={y}
              x2={padX + plotW}
              y2={y}
              stroke="rgba(148,163,184,0.16)"
              strokeDasharray={v === 45 ? '4 4' : undefined}
            />
            <text x={4} y={y + 4} fill="#64748b" fontSize="10" fontFamily="monospace">
              {v}
            </text>
          </g>
        )
      })}

      <path d={areaPath} fill="url(#fpsFill)" />
      <path d={linePath} fill="none" stroke="#38bdf8" strokeWidth="2.2" />

      {points.map((pt, i) =>
        pt.s.fps < 48 ? (
          <circle
            key={i}
            cx={pt.x}
            cy={pt.y}
            r="3.2"
            fill={pt.s.fps < 35 ? '#f87171' : '#fbbf24'}
          />
        ) : null,
      )}
    </svg>
  )
}
