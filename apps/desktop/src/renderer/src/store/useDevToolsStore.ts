import {useCallback, useEffect, useMemo, useRef, useState} from 'react'

import type {
  DevToolsEnvelope,
  FpsSamplePayload,
  IntentTracePayload,
  LogEntryPayload,
  NetworkEntry,
  NetworkRequestEndPayload,
  NetworkRequestErrorPayload,
  NetworkRequestStartPayload,
  PerfMarkPayload,
  PerfMeasurePayload,
  ScreenConfigPayload,
  StoreChangePayload,
  StorePrefix,
} from '@granite-devtools/protocol'

import type {ConnectedSession, ServerStatus} from '../../../main/collector'

export interface LogRecord extends LogEntryPayload {
  id: string
  sessionId: string
  deviceId: string
  ts: number
}

export interface FpsRecord extends FpsSamplePayload {
  sessionId: string
  deviceId: string
  ts: number
}

export interface MeasureRecord extends PerfMeasurePayload {
  id: string
  sessionId: string
  deviceId: string
  ts: number
}

export interface MarkRecord extends PerfMarkPayload {
  id: string
  sessionId: string
  deviceId: string
  ts: number
}

export interface IntentTraceRecord extends IntentTracePayload {
  id: string
  sessionId: string
  deviceId: string
  ts: number
}

export interface StoreChangeRecord extends StoreChangePayload {
  id: string
  sessionId: string
  deviceId: string
  ts: number
}

export interface ScreenConfigRecord extends ScreenConfigPayload {
  sessionId: string
  deviceId: string
  ts: number
}

const MAX_NETWORK = 500
const MAX_LOGS = 1000
const MAX_FPS = 180
const MAX_MEASURES = 400
const MAX_INTENT_TRACES = 600
const MAX_STORE_CHANGES = 500

const setNestedPath = (
  target: Record<string, unknown>,
  dottedPath: string,
  value: unknown,
): void => {
  const parts = dottedPath.split('.').slice(1)
  if (parts.length === 0) return
  let cursor = target
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]
    const existing = cursor[key]
    if (!existing || typeof existing !== 'object' || Array.isArray(existing)) {
      cursor[key] = {}
    }
    cursor = cursor[key] as Record<string, unknown>
  }
  cursor[parts[parts.length - 1]] = value
}

const clamp = <T>(arr: T[], max: number): T[] =>
  arr.length > max ? arr.slice(arr.length - max) : arr

export interface DevToolsState {
  status: ServerStatus
  sessions: ConnectedSession[]
  activeSessionId: string
  isPaused: boolean
  network: NetworkEntry[]
  logs: LogRecord[]
  fpsSamples: FpsRecord[]
  measures: MeasureRecord[]
  marks: MarkRecord[]
  intentTraces: IntentTraceRecord[]
  storeChanges: StoreChangeRecord[]
  screenConfigs: ScreenConfigRecord[]
  storeSnapshots: Record<StorePrefix, Record<string, unknown>>
}

const initialStatus: ServerStatus = {
  isRunning: false,
  port: 9091,
  lanIps: [],
  connectedCount: 0,
}

export const useDevToolsStore = () => {
  const [status, setStatus] = useState<ServerStatus>(initialStatus)
  const [sessions, setSessions] = useState<ConnectedSession[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string>('all')
  const [isPaused, setIsPaused] = useState(false)
  const [network, setNetwork] = useState<NetworkEntry[]>([])
  const [logs, setLogs] = useState<LogRecord[]>([])
  const [fpsSamples, setFpsSamples] = useState<FpsRecord[]>([])
  const [measures, setMeasures] = useState<MeasureRecord[]>([])
  const [marks, setMarks] = useState<MarkRecord[]>([])
  const [intentTraces, setIntentTraces] = useState<IntentTraceRecord[]>([])
  const [storeChanges, setStoreChanges] = useState<StoreChangeRecord[]>([])
  const [screenConfigs, setScreenConfigs] = useState<ScreenConfigRecord[]>([])

  const isPausedRef = useRef(false)
  isPausedRef.current = isPaused
  const rawEventsRef = useRef<DevToolsEnvelope[]>([])

  const ingestEvents = useCallback((events: DevToolsEnvelope[]) => {
    if (isPausedRef.current || events.length === 0) return

    rawEventsRef.current = clamp(
      [...rawEventsRef.current, ...events],
      3000,
    )

    const netUpdates: DevToolsEnvelope[] = []
    const nextLogs: LogRecord[] = []
    const nextFps: FpsRecord[] = []
    const nextMeasures: MeasureRecord[] = []
    const nextMarks: MarkRecord[] = []
    const nextIntents: IntentTraceRecord[] = []
    const nextStoreChanges: StoreChangeRecord[] = []
    const nextScreens: ScreenConfigRecord[] = []

    for (const ev of events) {
      const uid = `${ev.sessionId}-${ev.seq}-${ev.ts}`
      if (ev.channel === 'network') {
        netUpdates.push(ev)
      } else if (ev.channel === 'logs' && ev.type === 'entry') {
        nextLogs.push({
          id: uid,
          sessionId: ev.sessionId,
          deviceId: ev.deviceId,
          ts: ev.ts,
          ...(ev.payload as LogEntryPayload),
        })
      } else if (ev.channel === 'perf') {
        if (ev.type === 'fps.sample') {
          nextFps.push({
            sessionId: ev.sessionId,
            deviceId: ev.deviceId,
            ts: ev.ts,
            ...(ev.payload as FpsSamplePayload),
          })
        } else if (ev.type === 'measure') {
          nextMeasures.push({
            id: uid,
            sessionId: ev.sessionId,
            deviceId: ev.deviceId,
            ts: ev.ts,
            ...(ev.payload as PerfMeasurePayload),
          })
        } else if (ev.type === 'mark') {
          nextMarks.push({
            id: uid,
            sessionId: ev.sessionId,
            deviceId: ev.deviceId,
            ts: ev.ts,
            ...(ev.payload as PerfMarkPayload),
          })
        }
      } else if (ev.channel === 'granite') {
        if (ev.type === 'intent.trace') {
          nextIntents.push({
            id: uid,
            sessionId: ev.sessionId,
            deviceId: ev.deviceId,
            ts: ev.ts,
            ...(ev.payload as IntentTracePayload),
          })
        } else if (ev.type === 'store.change') {
          nextStoreChanges.push({
            id: uid,
            sessionId: ev.sessionId,
            deviceId: ev.deviceId,
            ts: ev.ts,
            ...(ev.payload as StoreChangePayload),
          })
        } else if (ev.type === 'screen.config') {
          nextScreens.push({
            sessionId: ev.sessionId,
            deviceId: ev.deviceId,
            ts: ev.ts,
            ...(ev.payload as ScreenConfigPayload),
          })
        }
      }
    }

    if (netUpdates.length > 0) {
      setNetwork((prev) => {
        const byId = new Map<string, NetworkEntry>()
        for (const item of prev) byId.set(item.requestId, item)

        for (const ev of netUpdates) {
          if (ev.type === 'request.start') {
            const p = ev.payload as NetworkRequestStartPayload
            byId.set(p.requestId, {
              requestId: p.requestId,
              sessionId: ev.sessionId,
              deviceId: ev.deviceId,
              source: p.source,
              method: p.method,
              url: p.url,
              requestHeaders: p.headers ?? {},
              requestBody: p.body,
              requestBodySize: p.bodySize,
              startedAt: p.startedAt,
              state: 'pending',
            })
          } else if (ev.type === 'request.end') {
            const p = ev.payload as NetworkRequestEndPayload
            const existing = byId.get(p.requestId)
            if (existing) {
              byId.set(p.requestId, {
                ...existing,
                status: p.status,
                statusText: p.statusText,
                responseHeaders: p.headers ?? {},
                responseBody: p.body,
                responseBodySize: p.bodySize,
                durationMs: p.durationMs,
                ttfbMs: p.ttfbMs,
                endedAt: p.endedAt,
                isTruncated: p.isTruncated,
                state: p.status >= 400 ? 'error' : 'success',
              })
            }
          } else if (ev.type === 'request.error') {
            const p = ev.payload as NetworkRequestErrorPayload
            const existing = byId.get(p.requestId)
            if (existing) {
              byId.set(p.requestId, {
                ...existing,
                durationMs: p.durationMs,
                endedAt: p.endedAt,
                errorMessage: p.message,
                state: p.isAborted ? 'aborted' : 'error',
              })
            }
          }
        }

        const list = Array.from(byId.values()).sort(
          (a, b) => a.startedAt - b.startedAt,
        )
        return clamp(list, MAX_NETWORK)
      })
    }

    if (nextLogs.length > 0) {
      setLogs((prev) => clamp([...prev, ...nextLogs], MAX_LOGS))
    }
    if (nextFps.length > 0) {
      setFpsSamples((prev) => clamp([...prev, ...nextFps], MAX_FPS))
    }
    if (nextMeasures.length > 0) {
      setMeasures((prev) => clamp([...prev, ...nextMeasures], MAX_MEASURES))
    }
    if (nextMarks.length > 0) {
      setMarks((prev) => clamp([...prev, ...nextMarks], MAX_MEASURES))
    }
    if (nextIntents.length > 0) {
      setIntentTraces((prev) =>
        clamp([...prev, ...nextIntents], MAX_INTENT_TRACES),
      )
    }
    if (nextStoreChanges.length > 0) {
      setStoreChanges((prev) =>
        clamp([...prev, ...nextStoreChanges], MAX_STORE_CHANGES),
      )
    }
    if (nextScreens.length > 0) {
      setScreenConfigs((prev) => {
        const byRoute = new Map<string, ScreenConfigRecord>()
        for (const s of prev) byRoute.set(`${s.sessionId}:${s.route}`, s)
        for (const s of nextScreens) byRoute.set(`${s.sessionId}:${s.route}`, s)
        return Array.from(byRoute.values()).sort((a, b) => b.ts - a.ts)
      })
    }
  }, [])

  useEffect(() => {
    const bridge = window.graniteDevTools
    if (!bridge) return

    void bridge.getStatus().then((s) => {
      if (s) setStatus(s)
    })

    const offStatus = bridge.onStatus((s) => setStatus(s))
    const offSession = bridge.onSession((session) => {
      setSessions((prev) => {
        // Deduplicate by deviceId so Metro reloads update the existing device slot.
        const idx = prev.findIndex((s) => s.deviceId === session.deviceId)
        if (idx >= 0) {
          const existing = prev[idx]
          // Ignore late close events from a superseded session on the same device.
          if (!session.isConnected && existing.sessionId !== session.sessionId) {
            return prev
          }
          const next = [...prev]
          next[idx] = session
          return next
        }
        return [session, ...prev]
      })
    })
    const offEvents = bridge.onEvents((events) => ingestEvents(events))

    return () => {
      offStatus()
      offSession()
      offEvents()
    }
  }, [ingestEvents])

  const clearAll = useCallback(() => {
    rawEventsRef.current = []
    setSessions((prev) => prev.filter((s) => s.isConnected))
    setNetwork([])
    setLogs([])
    setFpsSamples([])
    setMeasures([])
    setMarks([])
    setIntentTraces([])
    setStoreChanges([])
    setScreenConfigs([])
  }, [])

  const exportSessionJson = useCallback((): string => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        sessions,
        events: rawEventsRef.current,
      },
      null,
      2,
    )
  }, [sessions])

  const importSessionJson = useCallback(
    (raw: string): {isOk: boolean; message?: string} => {
      try {
        const parsed = JSON.parse(raw) as {
          sessions?: ConnectedSession[]
          events?: DevToolsEnvelope[]
        }
        if (Array.isArray(parsed.sessions)) {
          setSessions(parsed.sessions)
        }
        if (Array.isArray(parsed.events)) {
          clearAll()
          ingestEvents(parsed.events)
        }
        return {isOk: true}
      } catch (err) {
        return {
          isOk: false,
          message: err instanceof Error ? err.message : 'Invalid session file',
        }
      }
    },
    [clearAll, ingestEvents],
  )

  const matchSession = useCallback(
    (deviceId: string) =>
      activeSessionId === 'all' || deviceId === activeSessionId,
    [activeSessionId],
  )

  const filteredNetwork = useMemo(
    () => network.filter((n) => matchSession(n.deviceId)),
    [network, matchSession],
  )
  const filteredLogs = useMemo(
    () => logs.filter((l) => matchSession(l.deviceId)),
    [logs, matchSession],
  )
  const filteredFps = useMemo(
    () => fpsSamples.filter((f) => matchSession(f.deviceId)),
    [fpsSamples, matchSession],
  )
  const filteredMeasures = useMemo(
    () => measures.filter((m) => matchSession(m.deviceId)),
    [measures, matchSession],
  )
  const filteredMarks = useMemo(
    () => marks.filter((m) => matchSession(m.deviceId)),
    [marks, matchSession],
  )
  const filteredIntents = useMemo(
    () => intentTraces.filter((t) => matchSession(t.deviceId)),
    [intentTraces, matchSession],
  )
  const filteredStoreChanges = useMemo(
    () => storeChanges.filter((c) => matchSession(c.deviceId)),
    [storeChanges, matchSession],
  )
  const filteredScreens = useMemo(
    () => screenConfigs.filter((s) => matchSession(s.deviceId)),
    [screenConfigs, matchSession],
  )

  const storeSnapshots = useMemo(() => {
    const snapshots: Record<StorePrefix, Record<string, unknown>> = {
      ls: {},
      gs: {},
      ps: {},
    }
    for (const change of filteredStoreChanges) {
      if (!change.isSuccess) continue
      const root = snapshots[change.store]
      if (!root) continue
      const val = change.isRedacted
        ? `[REDACTED · ${change.nextShape ?? 'unknown'}]`
        : change.nextValue
      if (change.operation === 'snapshot' && val && typeof val === 'object') {
        snapshots[change.store] = {...(val as Record<string, unknown>)}
      } else {
        setNestedPath(root, change.path, val)
      }
    }
    return snapshots
  }, [filteredStoreChanges])

  return {
    status,
    sessions,
    activeSessionId,
    setActiveSessionId,
    isPaused,
    setIsPaused,
    network: filteredNetwork,
    logs: filteredLogs,
    fpsSamples: filteredFps,
    measures: filteredMeasures,
    marks: filteredMarks,
    intentTraces: filteredIntents,
    storeChanges: filteredStoreChanges,
    screenConfigs: filteredScreens,
    storeSnapshots,
    clearAll,
    exportSessionJson,
    importSessionJson,
  }
}
