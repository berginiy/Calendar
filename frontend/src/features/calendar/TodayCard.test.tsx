import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import { TodayCard } from './TodayCard'

dayjs.locale('ru')
import type { CalendarDay } from '../../types/api'

const base: CalendarDay = {
  date: '2026-12-09', workingDay: true, capacity: 10, occupied: 4, free: 6, occupancyLevel: 'FREE', myStatus: 'NONE',
  myRecordId: null, canBook: true, canRemote: true, canCancel: false, unavailableReason: null,
}

function setup(day: Partial<CalendarDay> = {}) {
  const h = { onBook: vi.fn(), onRemote: vi.fn(), onCancel: vi.fn(), onReport: vi.fn() }
  render(<TodayCard day={{ ...base, ...day }} loading={false} busy={false} {...h} />)
  return h
}

describe('TodayCard', () => {
  it('без отметки предлагает выбрать офис или удалёнку одним нажатием', async () => {
    const h = setup()
    expect(screen.getByText('Где вы работаете сегодня?')).toBeInTheDocument()
    expect(screen.getByText('Среда, 9 декабря')).toBeInTheDocument()
    expect(screen.getByText('Занято 4 из 10, свободно 6')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /В офис/ }))
    expect(h.onBook).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-09' }))
    await userEvent.click(screen.getByRole('button', { name: /Удалённо/ }))
    expect(h.onRemote).toHaveBeenCalledTimes(1)
  })

  it('кнопки недоступны, если нельзя записаться, и причина видна', () => {
    setup({ canBook: false, canRemote: false, free: 0, occupied: 10, unavailableReason: 'Свободных мест нет' })
    expect(screen.getByRole('button', { name: /В офис/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Удалённо/ })).toBeDisabled()
    expect(screen.getByText('Свободных мест нет')).toBeInTheDocument()
    expect(screen.getByText('Занято 10 из 10, мест нет')).toBeInTheDocument()
  })

  it('в офисе: можно отменить', async () => {
    const h = setup({ myStatus: 'OFFICE', myRecordId: 3, canCancel: true })
    expect(screen.getByText('Вы в офисе')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Отменить' }))
    expect(h.onCancel).toHaveBeenCalledTimes(1)
  })

  it('удалённо: есть переход к отчёту', async () => {
    const h = setup({ myStatus: 'REMOTE', myRecordId: 4 })
    expect(screen.getByText('Вы работаете удалённо')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Заполнить отчёт' }))
    expect(h.onReport).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Отменить' })).not.toBeInTheDocument()
  })

  it('в выходной действий нет', () => {
    setup({ workingDay: false })
    expect(screen.getByText('Сегодня выходной')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
