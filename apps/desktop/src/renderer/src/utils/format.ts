export const formatTime = (ts: number): string => {
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  const ms = String(d.getMilliseconds()).padStart(3, '0')
  return `${hh}:${mm}:${ss}.${ms}`
}

export const formatDuration = (ms?: number): string => {
  if (ms === undefined || Number.isNaN(ms)) return '—'
  if (ms < 1) return '<1 ms'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}

export const formatBytes = (bytes?: number): string => {
  if (!bytes || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export const splitUrl = (rawUrl: string): {path: string; host: string} => {
  try {
    const parsed = new URL(rawUrl)
    return {
      host: parsed.host,
      path: `${parsed.pathname}${parsed.search}`,
    }
  } catch {
    return {host: '', path: rawUrl}
  }
}

export const copyToClipboard = async (text: string): Promise<boolean> => {
  if (window.graniteDevTools) {
    return window.graniteDevTools.copyText(text)
  }
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
