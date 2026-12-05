import { isHttpUrl } from './url'

export function SafeLinks({ links }: { links: string[] }) {
  if (links.length === 0) return null
  return (
    <ul style={{ margin: 0, paddingLeft: 18 }}>
      {links.map((l) => (
        <li key={l} style={{ wordBreak: 'break-all' }}>
          {isHttpUrl(l)
            ? <a href={l} target="_blank" rel="noopener noreferrer">{l}</a>
            : <span>{l}</span>}
        </li>
      ))}
    </ul>
  )
}
