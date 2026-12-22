import {execFile} from 'node:child_process'

export interface AdbReverseResult {
  isOk: boolean
  message: string
}

/**
 * Runs `adb reverse tcp:<port> tcp:<port>` so connected Android emulators
 * and USB devices can reach the desktop collector at localhost:<port>.
 */
export const runAdbReverse = (port: number): Promise<AdbReverseResult> =>
  new Promise((resolve) => {
    execFile(
      'adb',
      ['reverse', `tcp:${port}`, `tcp:${port}`],
      {timeout: 5000},
      (error, stdout, stderr) => {
        if (error) {
          resolve({
            isOk: false,
            message: stderr?.trim() || error.message || 'adb reverse failed',
          })
          return
        }
        resolve({
          isOk: true,
          message: stdout?.trim() || `Forwarded tcp:${port} -> tcp:${port}`,
        })
      },
    )
  })
