import {
  safeSerialize,
  type LogEntryPayload,
  type LogLevel,
  type RedactionOptions,
} from '@granite-devtools/protocol'

export interface ConsoleInterceptorOptions {
  emit: (payload: LogEntryPayload) => void
  redaction: RedactionOptions
  captureConsole: boolean
  captureErrors: boolean
}

const LEVELS: Array<'debug' | 'log' | 'info' | 'warn' | 'error'> = [
  'debug',
  'log',
  'info',
  'warn',
  'error',
]

const formatArgSummary = (args: unknown[]): string =>
  args
    .map((arg) => {
      if (typeof arg === 'string') return arg
      if (arg instanceof Error) return `${arg.name}: ${arg.message}`
      try {
        return JSON.stringify(arg)
      } catch {
        return String(arg)
      }
    })
    .join(' ')

const extractStack = (args: unknown[]): string | undefined => {
  for (const arg of args) {
    if (arg instanceof Error && arg.stack) return arg.stack
  }
  return undefined
}

/**
 * Intercepts console methods (preserving every argument — unlike Reactotron's
 * console.warn truncation) plus RN ErrorUtils global errors.
 */
export const installConsoleInterceptor = (
  opts: ConsoleInterceptorOptions,
): (() => void) => {
  const cleanups: Array<() => void> = []

  if (opts.captureConsole && typeof console !== 'undefined') {
    let isEmitting = false
    for (const level of LEVELS) {
      const original = console[level].bind(console)
      console[level] = (...args: unknown[]) => {
        original(...args)
        if (isEmitting) return
        isEmitting = true
        try {
          const payload: LogEntryPayload = {
            level: level as LogLevel,
            message: formatArgSummary(args),
            args: args.map((arg) =>
              safeSerialize(arg, {maxDepth: 5, redaction: opts.redaction}),
            ),
            stack: extractStack(args),
          }
          opts.emit(payload)
        } finally {
          isEmitting = false
        }
      }
      cleanups.push(() => {
        console[level] = original
      })
    }
  }

  if (opts.captureErrors) {
    const g = globalThis as unknown as {
      ErrorUtils?: {
        getGlobalHandler?: () => (error: Error, isFatal?: boolean) => void
        setGlobalHandler?: (
          handler: (error: Error, isFatal?: boolean) => void,
        ) => void
      }
      addEventListener?: (type: string, listener: (e: unknown) => void) => void
      removeEventListener?: (
        type: string,
        listener: (e: unknown) => void,
      ) => void
    }

    if (g.ErrorUtils?.getGlobalHandler && g.ErrorUtils?.setGlobalHandler) {
      const prevHandler = g.ErrorUtils.getGlobalHandler()
      g.ErrorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
        opts.emit({
          level: isFatal ? 'fatal' : 'error',
          tag: 'ErrorUtils',
          message: error?.message ?? String(error),
          args: [safeSerialize(error, {redaction: opts.redaction})],
          stack: error?.stack,
          isUnhandled: true,
        })
        prevHandler?.(error, isFatal)
      })
      cleanups.push(() => {
        g.ErrorUtils?.setGlobalHandler?.(prevHandler)
      })
    }

    if (g.addEventListener) {
      const onRejection = (event: unknown) => {
        const reason = (event as {reason?: unknown})?.reason ?? event
        const err = reason instanceof Error ? reason : undefined
        opts.emit({
          level: 'error',
          tag: 'UnhandledPromise',
          message: err?.message ?? String(reason),
          args: [safeSerialize(reason, {redaction: opts.redaction})],
          stack: err?.stack,
          isUnhandled: true,
        })
      }
      g.addEventListener('unhandledrejection', onRejection)
      cleanups.push(() => {
        g.removeEventListener?.('unhandledrejection', onRejection)
      })
    }
  }

  return () => {
    for (const fn of cleanups) fn()
  }
}
