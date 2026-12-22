import React, {useState} from 'react'

export interface JsonViewerProps {
  value: unknown
  label?: string
  defaultExpanded?: boolean
}

const renderPrimitive = (value: unknown): React.ReactNode => {
  if (value === null) return <span className="jv-null">null</span>
  if (value === undefined) return <span className="jv-null">undefined</span>
  if (typeof value === 'boolean') {
    return <span className="jv-bool">{String(value)}</span>
  }
  if (typeof value === 'number') {
    return <span className="jv-num">{value}</span>
  }
  if (typeof value === 'string') {
    if (value === '[REDACTED]' || value.startsWith('[REDACTED')) {
      return <span className="jv-redacted">{value}</span>
    }
    return <span className="jv-str">{JSON.stringify(value)}</span>
  }
  return <span>{String(value)}</span>
}

const JsonNode = ({
  name,
  value,
  depth,
}: {
  name?: string
  value: unknown
  depth: number
}) => {
  const isObj = value !== null && typeof value === 'object'
  const [expanded, setExpanded] = useState(depth < 2)

  if (!isObj) {
    return (
      <div className="jv-row">
        {name !== undefined && <span className="jv-key">{name}: </span>}
        {renderPrimitive(value)}
      </div>
    )
  }

  const isArr = Array.isArray(value)
  const entries = isArr
    ? (value as unknown[]).map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>)

  if (entries.length === 0) {
    return (
      <div className="jv-row">
        {name !== undefined && <span className="jv-key">{name}: </span>}
        <span className="jv-punct">{isArr ? '[]' : '{}'}</span>
      </div>
    )
  }

  return (
    <div className="jv-branch">
      <button
        type="button"
        className="jv-toggle"
        onClick={() => setExpanded((prev) => !prev)}>
        <span className="jv-caret">{expanded ? '▾' : '▸'}</span>
        {name !== undefined && <span className="jv-key">{name}: </span>}
        <span className="jv-punct">
          {isArr ? `Array(${entries.length})` : `{${entries.length}}`}
        </span>
      </button>
      {expanded && (
        <div className="jv-children">
          {entries.map(([k, v]) => (
            <JsonNode key={k} name={k} value={v} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  )
}

export const JsonViewer = ({value, label}: JsonViewerProps) => {
  if (value === undefined) {
    return <div className="empty-inline">No data</div>
  }
  if (typeof value === 'string' && !value.startsWith('[REDACTED')) {
    return <pre className="code-block">{value}</pre>
  }
  return (
    <div className="jv-root">
      {label && <div className="jv-header">{label}</div>}
      <JsonNode value={value} depth={0} />
    </div>
  )
}
