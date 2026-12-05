import type { QuotaPeriod } from '../../types/api'

const SOURCE_TEXT = { INDIVIDUAL: 'индивидуальная квота', GLOBAL: 'общее правило', NONE: '' } as const

/** «1 из 2, осталось 1 (индивидуальная квота)» либо «использовано 3, без ограничений». */
export function describeQuota(p: QuotaPeriod): string {
  if (p.unlimited || p.limit === null) return `использовано ${p.used}, без ограничений`
  const src = SOURCE_TEXT[p.source]
  return `${p.used} из ${p.limit}, осталось ${p.remaining ?? 0}${src ? ` (${src})` : ''}`
}
