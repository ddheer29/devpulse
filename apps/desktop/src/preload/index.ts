import type {DevToolsEnvelope} from '@granite-devtools/protocol'
import {contextBridge, ipcRenderer} from 'electron'

import type {AdbReverseResult} from '../main/adb'
import type {ConnectedSession, ServerStatus} from '../main/collector'

const api = {
  getStatus: (): Promise<ServerStatus | undefined> =>
    ipcRenderer.invoke('devtools:get-status'),
  runAdbReverse: (): Promise<AdbReverseResult> =>
    ipcRenderer.invoke('devtools:adb-reverse'),
  copyText: (text: string): Promise<boolean> =>
    ipcRenderer.invoke('devtools:copy-text', text),
  exportSession: (
    json: string,
  ): Promise<{isOk: boolean; canceled?: boolean; filePath?: string; message?: string}> =>
    ipcRenderer.invoke('devtools:export-session', json),
  importSession: (): Promise<{
    isOk: boolean
    canceled?: boolean
    content?: string
    filePath?: string
    message?: string
  }> => ipcRenderer.invoke('devtools:import-session'),
  onEvents: (cb: (events: DevToolsEnvelope[]) => void): (() => void) => {
    const listener = (_e: unknown, events: DevToolsEnvelope[]) => cb(events)
    ipcRenderer.on('devtools:events', listener)
    return () => ipcRenderer.removeListener('devtools:events', listener)
  },
  onSession: (cb: (session: ConnectedSession) => void): (() => void) => {
    const listener = (_e: unknown, session: ConnectedSession) => cb(session)
    ipcRenderer.on('devtools:session', listener)
    return () => ipcRenderer.removeListener('devtools:session', listener)
  },
  onStatus: (cb: (status: ServerStatus) => void): (() => void) => {
    const listener = (_e: unknown, status: ServerStatus) => cb(status)
    ipcRenderer.on('devtools:status', listener)
    return () => ipcRenderer.removeListener('devtools:status', listener)
  },
}

contextBridge.exposeInMainWorld('graniteDevTools', api)
