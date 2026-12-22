const DEFAULT_REDACTED_HEADERS = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-auth-token',
  'x-csrf-token',
  'x-access-token',
])

const DEFAULT_SENSITIVE_KEY_PATTERN =
  /(password|passwd|secret|token|api[-_]?key|pan|cvv|cvc|pin|card[-_]?number|ssn|wrapped[-_]?key|private[-_]?key|key[-_]?ref)/i

export const REDACTED_VALUE = '[REDACTED]'

export interface RedactionOptions {
  isEnabled?: boolean
  extraHeaders?: string[]
  sensitiveKeyPattern?: RegExp
  sensitiveStorePaths?: RegExp[]
}

/**
 * Redacts sensitive HTTP header values while preserving header keys.
 */
export const redactHeaders = (
  headers: Record<string, string>,
  options: RedactionOptions = {},
): Record<string, string> => {
  if (options.isEnabled === false) return {...headers}
  const blocked = new Set(DEFAULT_REDACTED_HEADERS)
  for (const h of options.extraHeaders ?? []) {
    blocked.add(h.toLowerCase())
  }

  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(headers)) {
    out[key] = blocked.has(key.toLowerCase()) ? REDACTED_VALUE : value
  }
  return out
}

/**
 * Returns true when a dotted store path or object key matches sensitive patterns.
 */
export const isSensitiveKey = (
  key: string,
  options: RedactionOptions = {},
): boolean => {
  if (options.isEnabled === false) return false
  const pattern = options.sensitiveKeyPattern ?? DEFAULT_SENSITIVE_KEY_PATTERN
  if (pattern.test(key)) return true
  return (options.sensitiveStorePaths ?? []).some((re) => re.test(key))
}

/**
 * Deeply redacts object properties whose keys match sensitive patterns.
 */
export const redactObject = (
  value: unknown,
  options: RedactionOptions = {},
  seen = new WeakSet<object>(),
  depth = 0,
): unknown => {
  if (options.isEnabled === false || depth > 8) return value
  if (value === null || typeof value !== 'object') return value
  if (seen.has(value)) return '[Circular]'
  seen.add(value)

  if (Array.isArray(value)) {
    return value.map((item) => redactObject(item, options, seen, depth + 1))
  }

  const out: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    out[key] = isSensitiveKey(key, options)
      ? REDACTED_VALUE
      : redactObject(entry, options, seen, depth + 1)
  }
  return out
}
