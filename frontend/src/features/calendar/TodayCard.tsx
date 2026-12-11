import { Button, Card, Space, Typography } from 'antd'
import dayjs from 'dayjs'
import type { CalendarDay } from '../../types/api'
import { DeskMeter } from '../../components/DeskMeter'

const LEVEL = { FREE: 'free', ALMOST_FULL: 'almost', FULL: 'full' } as const

function title(date: string): string {
  const s = dayjs(date).format('dddd, D MMMM')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Главное действие дня: где вы работаете сегодня. Отметка в одно нажатие, без поиска по календарю. */
export function TodayCard({ day, loading, busy, onBook, onRemote, onCancel, onReport }: {
  day: CalendarDay | undefined
  loading: boolean
  busy: boolean
  onBook: (d: CalendarDay) => void
  onRemote: (d: CalendarDay) => void
  onCancel: (d: CalendarDay) => void
  onReport: (d: CalendarDay) => void
}) {
  if (loading) return <Card className="today-card" loading />
  if (!day) return null

  const level = LEVEL[day.occupancyLevel ?? 'FREE']
  const seats = day.free > 0 ? `Занято ${day.occupied} из ${day.capacity}, свободно ${day.free}` : `Занято ${day.occupied} из ${day.capacity}, мест нет`

  let state: 'off' | 'office' | 'remote' | 'none'
  if (!day.workingDay) state = 'off'
  else if (day.myStatus === 'OFFICE') state = 'office'
  else if (day.myStatus === 'REMOTE') state = 'remote'
  else state = 'none'

  return (
    <Card className={`today-card today-${state}`} aria-label="Сегодня">
      <div className="today-head">
        <Typography.Text type="secondary">{title(day.date)}</Typography.Text>
        {state === 'office' && <Typography.Title level={3} className="today-title">Вы в офисе</Typography.Title>}
        {state === 'remote' && <Typography.Title level={3} className="today-title">Вы работаете удалённо</Typography.Title>}
        {state === 'none' && <Typography.Title level={3} className="today-title">Где вы работаете сегодня?</Typography.Title>}
        {state === 'off' && <Typography.Title level={3} className="today-title">Сегодня выходной</Typography.Title>}
      </div>

      {state !== 'off' && (
        <div className="today-desks">
          <DeskMeter occupied={day.occupied} capacity={day.capacity} size="lg" level={level} />
          <Typography.Text type="secondary">{seats}</Typography.Text>
        </div>
      )}

      {state === 'none' && (
        <>
          <div className="today-actions">
            <Button type="primary" size="large" disabled={!day.canBook || busy} onClick={() => onBook(day)} className="today-btn">
              <b>В офис</b><small>{day.free > 0 ? `свободно ${day.free}` : 'мест нет'}</small>
            </Button>
            <Button size="large" disabled={!day.canRemote || busy} onClick={() => onRemote(day)} className="today-btn today-btn-remote">
              <b>Удалённо</b><small>{day.canRemote ? 'по квоте' : 'недоступно'}</small>
            </Button>
          </div>
          {day.unavailableReason && !day.canBook && !day.canRemote && (
            <Typography.Text type="secondary">{day.unavailableReason}</Typography.Text>
          )}
        </>
      )}

      {(state === 'office' || state === 'remote') && (
        <Space wrap className="today-actions">
          {state === 'remote' && <Button type="primary" onClick={() => onReport(day)}>Заполнить отчёт</Button>}
          {day.canCancel && <Button disabled={busy} onClick={() => onCancel(day)}>Отменить</Button>}
        </Space>
      )}
    </Card>
  )
}
