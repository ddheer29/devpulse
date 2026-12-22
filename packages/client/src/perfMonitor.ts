import type {FpsSamplePayload} from '@granite-devtools/protocol'

export interface PerfMonitorOptions {
  emitFps: (sample: FpsSamplePayload) => void
  sampleIntervalMs: number
}

const TARGET_FRAME_MS = 1000 / 60

/**
 * Tracks JS-thread frame rate and dropped frames using requestAnimationFrame.
 */
export const installFpsMonitor = (opts: PerfMonitorOptions): (() => void) => {
  if (typeof requestAnimationFrame === 'undefined') {
    return () => undefined
  }

  let isActive = true
  let rafId = 0
  let windowStart = Date.now()
  let lastFrame = windowStart
  let frameCount = 0
  let droppedFrames = 0
  let worstFrameMs = 0

  const tick = () => {
    if (!isActive) return
    const now = Date.now()
    const frameDelta = now - lastFrame
    lastFrame = now
    frameCount += 1

    if (frameDelta > worstFrameMs) {
      worstFrameMs = frameDelta
    }
    if (frameDelta > TARGET_FRAME_MS * 1.5) {
      droppedFrames += Math.max(1, Math.round(frameDelta / TARGET_FRAME_MS) - 1)
    }

    const windowMs = now - windowStart
    if (windowMs >= opts.sampleIntervalMs) {
      const fps = Math.min(
        60,
        Math.round((frameCount * 1000) / Math.max(1, windowMs)),
      )
      opts.emitFps({
        fps,
        frameCount,
        droppedFrames,
        worstFrameMs: Math.round(worstFrameMs),
        windowMs,
      })
      windowStart = now
      frameCount = 0
      droppedFrames = 0
      worstFrameMs = 0
    }

    rafId = requestAnimationFrame(tick)
  }

  rafId = requestAnimationFrame(tick)

  return () => {
    isActive = false
    if (typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(rafId)
    }
  }
}
