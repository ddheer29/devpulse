import {redactObject, type RedactionOptions} from './redact'

export const DEFAULT_MAX_STRING_LENGTH = 64 * 1024
export const DEFAULT_MAX_DEPTH = 6
export const DEFAULT_MAX_ARRAY_LENGTH = 200
export const DEFAULT_MAX_OBJECT_KEYS = 120

export interface SerializeOptions {
  maxDepth?: number
  maxStringLength?: number
  maxArrayLength?: number
  maxObjectKeys?: number
  redaction?: RedactionOptions
}

/**
 * Describes a value by its shape only (`{keyRef, wrappedKey}`, `string(44)`),
 * never its content — matches gstack's IntentLogger security invariant.
 */
export const describeShape = (value: unknown): string => {
  if (value === null || value === undefined) return String(value)
  if (Array.isArray(value)) return `array(${value.length})`
  if (typeof value === 'object') {
    const keys = Object.keys(value)
    const shown = keys.slice(0, 12).join(', ')
    return keys.length > 12 ? `{${shown}, +${keys.length - 12}}` : `{${shown}}`
  }
  if (typeof value === 'string') return `string(${value.length})`
  return typeof value
}

/**
 * Reduces an error to a safe summary string (status/code/message only).
 */
export const describeError = (error: unknown): string => {
  if (error === undefined || error === null) return String(error)
  if (typeof error === 'string') return error
  const e = error as Record<string, unknown>
  const response = e.response as Record<string, unknown> | undefined
  const parts = [
    e.status ?? e.statusCode ?? response?.status,
    e.code,
    e.message,
  ].filter((part) => part !== undefined && part !== null && part !== '')
  return parts.length > 0 ? parts.join(' | ') : describeShape(error)
}

const cloneSafe = (
  value: unknown,
  opts: Required<Omit<SerializeOptions, 'redaction'>>,
  seen: WeakSet<object>,
  depth: number,
): unknown => {
  if (value === null || value === undefined) return value
  const t = typeof value
  if (t === 'boolean' || t === 'number') {
    return Number.isFinite(value) ? value : String(value)
  }
  if (t === 'bigint') return `${value}n`
  if (t === 'symbol') return value.toString()
  if (t === 'function') {
    const name = (value as {name?: string}).name || 'anonymous'
    return `[Function: ${name}]`
  }
  if (t === 'string') {
    const s = value as string
    return s.length > opts.maxStringLength
      ? `${s.slice(0, opts.maxStringLength)}… [truncated ${s.length - opts.maxStringLength} chars]`
      : s
  }

  if (value instanceof Date) return value.toISOString()
  if (value instanceof RegExp) return value.toString()
  if (value instanceof Error) {
    return {
      __type: 'Error',
      name: value.name,
      message: value.message,
      stack: value.stack,
    }
  }

  if (typeof FormData !== 'undefined' && value instanceof FormData) {
    const parts: string[] = []
    ;(value as unknown as {_parts?: Array<[string, unknown]>})._parts?.forEach(
      ([k]) => parts.push(k),
    )
    return {__type: 'FormData', keys: parts}
  }

  if (seen.has(value as object)) return '[Circular]'
  if (depth >= opts.maxDepth) return `[${describeShape(value)}]`
  seen.add(value as object)

  if (Array.isArray(value)) {
    const sliced = value.slice(0, opts.maxArrayLength)
    const mapped = sliced.map((item) => cloneSafe(item, opts, seen, depth + 1))
    if (value.length > opts.maxArrayLength) {
      mapped.push(`… [+${value.length - opts.maxArrayLength} items]`)
    }
    return mapped
  }

  const entries = Object.entries(value as Record<string, unknown>)
  const out: Record<string, unknown> = {}
  const limited = entries.slice(0, opts.maxObjectKeys)
  for (const [k, v] of limited) {
    out[k] = cloneSafe(v, opts, seen, depth + 1)
  }
  if (entries.length > opts.maxObjectKeys) {
    out.__truncatedKeys = entries.length - opts.maxObjectKeys
  }
  return out
}

/**
 * Safely converts arbitrary JS values into bounded, JSON-serializable data
 * with circular-reference protection and optional sensitive-key redaction.
 */
export const safeSerialize = (
  value: unknown,
  options: SerializeOptions = {},
): unknown => {
  const opts = {
    maxDepth: options.maxDepth ?? DEFAULT_MAX_DEPTH,
    maxStringLength: options.maxStringLength ?? DEFAULT_MAX_STRING_LENGTH,
    maxArrayLength: options.maxArrayLength ?? DEFAULT_MAX_ARRAY_LENGTH,
    maxObjectKeys: options.maxObjectKeys ?? DEFAULT_MAX_OBJECT_KEYS,
  }
  const cloned = cloneSafe(value, opts, new WeakSet<object>(), 0)
  return options.redaction ? redactObject(cloned, options.redaction) : cloned
}

/**
 * Estimates UTF-8 byte length for a string or serialized value.
 */
export const estimateByteSize = (value: unknown): number => {
  if (value === undefined || value === null) return 0
  if (typeof value === 'string') return value.length
  try {
    return JSON.stringify(value).length
  } catch {
    return 0
  }
}

/**
 * Attempts to parse a JSON string; returns the original string if parsing fails.
 */
export const tryParseJson = (raw: string): unknown => {
  const trimmed = raw.trim()
  if (!trimmed) return raw
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return raw
  try {
    return JSON.parse(trimmed)
  } catch {
    return raw
  }
}
