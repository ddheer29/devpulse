import type {NetworkEntry} from './types'

const escapeShellArg = (value: string): string =>
  `'${value.replace(/'/g, "'\\''")}'`

/**
 * Generates a copy-pasteable cURL command from a captured network entry.
 */
export const buildCurlCommand = (entry: NetworkEntry): string => {
  const parts = [`curl -X ${entry.method.toUpperCase()}`]

  for (const [key, value] of Object.entries(entry.requestHeaders ?? {})) {
    if (key.toLowerCase() === 'content-length') continue
    parts.push(`  -H ${escapeShellArg(`${key}: ${value}`)}`)
  }

  if (entry.requestBody !== undefined && entry.requestBody !== null) {
    const bodyString =
      typeof entry.requestBody === 'string'
        ? entry.requestBody
        : JSON.stringify(entry.requestBody)
    if (bodyString.length > 0) {
      parts.push(`  --data-raw ${escapeShellArg(bodyString)}`)
    }
  }

  parts.push(`  ${escapeShellArg(entry.url)}`)
  return parts.join(' \\\n')
}
