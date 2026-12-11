import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App as AntApp } from 'antd'
import { AxiosError, type AxiosResponse } from 'axios'
import { CalendarPage } from './CalendarPage'
import { calendarApi, presenceApi, remoteWorkApi, tasksApi } from '../../api/endpoints'
import type { CalendarDay, Task } from '../../types/api'

vi.mock('../../api/endpoints', () => ({
  calendarApi: { get: vi.fn() },
  presenceApi: { book: vi.fn(), remote: vi.fn(), cancelBooking: vi.fn(), cancelRemote: vi.fn() },
  tasksApi: { range: vi.fn(), day: vi.fn(), create: vi.fn(), update: vi.fn(), setStatus: vi.fn(), remove: vi.fn() },
  remoteWorkApi: { quota: vi.fn(), report: vi.fn(), createReport: vi.fn(), updateReport: vi.fn() },
}))

const task = (date: string, status: Task['status'], id = 1): Task => ({
  id, title: `Задача ${id}`, description: null, assigneeId: 1, assigneeName: 'Я', createdById: 1, createdByName: 'Я',
  taskDate: date, dueTime: null, priority: 'NORMAL', status, createdAt: '', updatedAt: '',
  canEdit: true, canDelete: true, canChangeStatus: true,
})

const day = (n: number, over: Partial<CalendarDay> = {}): CalendarDay => ({
  date: `2026-11-${String(n).padStart(2, '0')}`, workingDay: true, capacity: 10, occupied: 7, free: 3,
  myStatus: 'NONE', myRecordId: null, canBook: true, canRemote: true, canCancel: false, unavailableReason: null, ...over,
})

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <AntApp>
      <QueryClientProvider client={qc}><CalendarPage /></QueryClientProvider>
    </AntApp>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(tasksApi.range).mockResolvedValue([])
  const period = { from: '2026-11-23', to: '2026-11-29', used: 1, limit: 2, unlimited: false, remaining: 1 }
  vi.mocked(remoteWorkApi.quota).mockResolvedValue({
    date: '2026-11-25',
    week: { ...period, source: 'INDIVIDUAL' },
    month: { ...period, from: '2026-11-01', to: '2026-11-30', used: 3, limit: 8, remaining: 5, source: 'GLOBAL' },
  })
})

describe('CalendarPage', () => {
  it('показывает занятость, «мест нет» и мой статус', async () => {
    vi.mocked(calendarApi.get).mockResolvedValue([
      day(2),
      day(3, { occupied: 10, free: 0, canBook: false, unavailableReason: 'Свободных мест нет' }),
      day(4, { myStatus: 'REMOTE', myRecordId: 1, canCancel: true }),
    ])
    renderPage()
    expect((await screen.findAllByText('Свободно 3 из 10')).length).toBeGreaterThan(0)
    const full = screen.getByRole('button', { name: /мест нет/i })
    expect(within(full).getByText('Мест нет')).toBeInTheDocument()
    const mine = screen.getByRole('button', { name: /Мой статус: Удалённо/ })
    expect(within(mine).getByText('Удалённо')).toBeInTheDocument()
  })

  it('создаёт бронирование и показывает подтверждение', async () => {
    vi.mocked(calendarApi.get).mockResolvedValue([day(2)])
    vi.mocked(presenceApi.book).mockResolvedValue({
      id: 1, date: '2026-11-02', type: 'OFFICE', status: 'ACTIVE', createdAt: '', cancelledAt: null,
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /Офис: 7 \/ 10/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Забронировать место' }))
    await waitFor(() => expect(presenceApi.book).toHaveBeenCalledWith('2026-11-02'))
    expect(await screen.findByText('Место забронировано')).toBeInTheDocument()
  })

  it('показывает ошибку API понятным текстом', async () => {
    vi.mocked(calendarApi.get).mockResolvedValue([day(2)])
    const err = new AxiosError('x')
    err.response = { status: 409, data: { code: 'NO_FREE_SEATS', message: 'На выбранную дату свободных мест нет' } } as AxiosResponse
    vi.mocked(presenceApi.book).mockRejectedValue(err)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /Офис: 7 \/ 10/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Забронировать место' }))
    expect(await screen.findByText('На выбранную дату свободных мест нет')).toBeInTheDocument()
  })

  it('отменяет запись после подтверждения', async () => {
    vi.mocked(calendarApi.get).mockResolvedValue([day(2, { myStatus: 'OFFICE', myRecordId: 42, canCancel: true })])
    vi.mocked(presenceApi.cancelBooking).mockResolvedValue({
      id: 42, date: '2026-11-02', type: 'OFFICE', status: 'CANCELLED', createdAt: '', cancelledAt: '',
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /Мой статус: В офисе/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Отменить запись' }))
    // во всплывающем подтверждении появляется вторая кнопка с тем же текстом
    const confirm = (await screen.findAllByRole('button', { name: 'Отменить запись' })).at(-1)!
    await userEvent.click(confirm)
    await waitFor(() => expect(presenceApi.cancelBooking).toHaveBeenCalledWith(42))
  })

  it('показывает ошибку загрузки с кнопкой повтора', async () => {
    vi.mocked(calendarApi.get).mockRejectedValue(new AxiosError('Network Error'))
    renderPage()
    expect(await screen.findByText(/Нет связи с сервером/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument()
  })

  it('показывает счётчик задач в ячейке дня', async () => {
    vi.mocked(calendarApi.get).mockResolvedValue([day(2)])
    vi.mocked(tasksApi.range).mockResolvedValue([task('2026-11-02', 'DONE', 1), task('2026-11-02', 'TODO', 2)])
    renderPage()
    expect(await screen.findByText('Задачи 1/2')).toBeInTheDocument()
  })

  it('задачи дня открываются во вкладке окна дня, а не на отдельной странице', async () => {
    vi.mocked(calendarApi.get).mockResolvedValue([day(2)])
    vi.mocked(tasksApi.range).mockResolvedValue([task('2026-11-02', 'TODO', 5)])
    vi.mocked(tasksApi.day).mockResolvedValue({
      date: '2026-11-02', tasks: [task('2026-11-02', 'TODO', 5)],
      progress: { total: 1, done: 0, inProgress: 0, todo: 1, percent: 0 },
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /Офис: 7 \/ 10/ }))
    await userEvent.click(await screen.findByRole('tab', { name: /Задачи \(1\)/ }))
    expect(await screen.findByText('Задача 5')).toBeInTheDocument()
    expect(tasksApi.day).toHaveBeenCalledWith('2026-11-02')
  })

  it('показывает квоту удалённой работы', async () => {
    vi.mocked(calendarApi.get).mockResolvedValue([day(2)])
    renderPage()
    expect(await screen.findByText('1 из 2, осталось 1 (индивидуальная квота)')).toBeInTheDocument()
    expect(screen.getByText('3 из 8, осталось 5 (общее правило)')).toBeInTheDocument()
  })

  it('у дня без удалённой работы вкладки «Отчёт» нет', async () => {
    vi.mocked(calendarApi.get).mockResolvedValue([day(2)])
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /Офис: 7 \/ 10/ }))
    expect(await screen.findByRole('tab', { name: 'Присутствие' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Отчёт' })).not.toBeInTheDocument()
  })

  it('у удалённого дня есть вкладка «Отчёт»', async () => {
    vi.mocked(calendarApi.get).mockResolvedValue([day(3, { myStatus: 'REMOTE', myRecordId: 7, canCancel: true })])
    vi.mocked(remoteWorkApi.report).mockResolvedValue({
      id: null, date: '2026-11-03', status: 'NOT_SUBMITTED', text: '', links: [], remoteDayActive: true,
      createdAt: null, updatedAt: null,
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /Офис: 7 \/ 10/ }))
    await userEvent.click(await screen.findByRole('tab', { name: 'Отчёт' }))
    expect(await screen.findByText('Отчёт не заполнен')).toBeInTheDocument()
    expect(remoteWorkApi.report).toHaveBeenCalledWith('2026-11-03')
  })
})
