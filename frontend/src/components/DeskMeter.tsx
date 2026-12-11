/**
 * «Ряд столов»: каждый квадрат — одно рабочее место, закрашенные заняты.
 * Для очень большого офиса вместо квадратов рисуется сплошная полоса.
 */
export function DeskMeter({ occupied, capacity, size = 'sm', level = 'free' }: {
  occupied: number
  capacity: number
  size?: 'sm' | 'lg'
  level?: 'free' | 'almost' | 'full'
}) {
  const cap = Math.max(0, capacity)
  const taken = Math.min(Math.max(0, occupied), cap)
  if (cap === 0) return null
  if (cap > 24) {
    return (
      <span className={`desks desks-${size} desks-${level} desks-bar`} aria-hidden="true">
        <span style={{ width: `${(taken * 100) / cap}%` }} />
      </span>
    )
  }
  return (
    <span className={`desks desks-${size} desks-${level}`} aria-hidden="true">
      {Array.from({ length: cap }, (_, i) => <i key={i} className={i < taken ? 'on' : ''} />)}
    </span>
  )
}

/** Знак бренда: четыре стола, один занят. */
export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="9" height="9" rx="2.5" fill="#5FD0B3" />
      <rect x="12" y="1" width="9" height="9" rx="2.5" fill="none" stroke="#5FD0B3" strokeWidth="1.6" />
      <rect x="1" y="12" width="9" height="9" rx="2.5" fill="none" stroke="#5FD0B3" strokeWidth="1.6" />
      <rect x="12" y="12" width="9" height="9" rx="2.5" fill="none" stroke="#5FD0B3" strokeWidth="1.6" />
    </svg>
  )
}
