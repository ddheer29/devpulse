import type {DevToolsEnvelope} from '@devpulse-tools/protocol'

import type {AdbReverseResult} from '../main/adb'
import type {ConnectedSession, ServerStatus} from '../main/collector'

export interface DevPulseBridge {
  getStatus: () => Promise<ServerStatus | undefined>
  runAdbReverse: () => Promise<AdbReverseResult>
  copyText: (text: string) => Promise<boolean>
  exportSession: (
    json: string,
  ) => Promise<{isOk: boolean; canceled?: boolean; filePath?: string; message?: string}>
  importSession: () => Promise<{
    isOk: boolean
    canceled?: boolean
    content?: string
    filePath?: string
    message?: string
  }>
  onEvents: (cb: (events: DevToolsEnvelope[]) => void) => () => void
  onSession: (cb: (session: ConnectedSession) => void) => () => void
  onStatus: (cb: (status: ServerStatus) => void) => () => void
}

declare global {
  interface Window {
    devPulse?: DevPulseBridge
  }
}
