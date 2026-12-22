import React, {useEffect, useRef, useState} from 'react'

import {GraniteTab} from './components/GraniteTab'
import {LogsTab} from './components/LogsTab'
import {NetworkTab} from './components/NetworkTab'
import {PerformanceTab} from './components/PerformanceTab'
import {TopBar, type ActiveTab} from './components/TopBar'
import {useDevToolsStore} from './store/useDevToolsStore'

export const App = () => {
  const store = useDevToolsStore()
  const [activeTab, setActiveTab] = useState<ActiveTab>('network')
  const [toast, setToast] = useState<string | undefined>(undefined)
  const searchRef = useRef<HTMLInputElement | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast((cur) => (cur === msg ? undefined : cur)), 2800)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault()
        store.clearAll()
        showToast('Cleared session events')
      } else if (
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        if (e.key === '1') setActiveTab('network')
        if (e.key === '2') setActiveTab('logs')
        if (e.key === '3') setActiveTab('performance')
        if (e.key === '4') setActiveTab('granite')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store])

  const handleAdbReverse = async () => {
    if (!window.graniteDevTools) {
      showToast('adb reverse requires Electron desktop runtime')
      return
    }
    const res = await window.graniteDevTools.runAdbReverse()
    showToast(res.isOk ? `✓ ${res.message}` : `✗ ${res.message}`)
  }

  const handleExport = async () => {
    const json = store.exportSessionJson()
    if (!window.graniteDevTools) {
      const blob = new Blob([json], {type: 'application/json'})
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `granite-devtools-${Date.now()}.json`
      a.click()
      URL.revokeObjectURL(url)
      showToast('Session exported')
      return
    }
    const res = await window.graniteDevTools.exportSession(json)
    if (res.isOk) showToast('Session exported')
    else if (!res.canceled) showToast(`Export failed: ${res.message ?? 'unknown'}`)
  }

  const handleImport = async () => {
    if (!window.graniteDevTools) {
      showToast('Import requires Electron desktop runtime')
      return
    }
    const res = await window.graniteDevTools.importSession()
    if (res.isOk && res.content) {
      const imported = store.importSessionJson(res.content)
      showToast(imported.isOk ? 'Session imported' : `Import error: ${imported.message}`)
    }
  }

  const errorLogCount = store.logs.filter(
    (l) => l.level === 'error' || l.level === 'fatal',
  ).length

  return (
    <div className="app-shell">
      <TopBar
        status={store.status}
        sessions={store.sessions}
        activeSessionId={store.activeSessionId}
        onSelectSession={store.setActiveSessionId}
        isPaused={store.isPaused}
        onTogglePause={() => store.setIsPaused((prev) => !prev)}
        onAdbReverse={() => void handleAdbReverse()}
        onExport={() => void handleExport()}
        onImport={() => void handleImport()}
        onClear={() => {
          store.clearAll()
          showToast('Cleared')
        }}
        toastMessage={toast}
      />

      <nav className="nav-tabs" aria-label="Inspector sections">
        <button
          type="button"
          className={`nav-tab ${activeTab === 'network' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('network')}>
          <span>Network</span>
          <span className="nav-count">{store.network.length}</span>
        </button>
        <button
          type="button"
          className={`nav-tab ${activeTab === 'logs' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('logs')}>
          <span>Logs</span>
          <span className={`nav-count ${errorLogCount > 0 ? 'nav-count-err' : ''}`}>
            {store.logs.length}
          </span>
        </button>
        <button
          type="button"
          className={`nav-tab ${activeTab === 'performance' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('performance')}>
          <span>Performance</span>
          <span className="nav-count">{store.measures.length}</span>
        </button>
        <button
          type="button"
          className={`nav-tab ${activeTab === 'granite' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('granite')}>
          <span>Granite</span>
          <span className="nav-count">
            {store.intentTraces.length + store.storeChanges.length}
          </span>
        </button>
      </nav>

      <main className="main-content">
        {activeTab === 'network' && (
          <NetworkTab entries={store.network} searchRef={searchRef} />
        )}
        {activeTab === 'logs' && (
          <LogsTab logs={store.logs} searchRef={searchRef} />
        )}
        {activeTab === 'performance' && (
          <PerformanceTab
            fpsSamples={store.fpsSamples}
            measures={store.measures}
            marks={store.marks}
          />
        )}
        {activeTab === 'granite' && (
          <GraniteTab
            intentTraces={store.intentTraces}
            storeChanges={store.storeChanges}
            storeSnapshots={store.storeSnapshots}
            screenConfigs={store.screenConfigs}
          />
        )}
      </main>
    </div>
  )
}
