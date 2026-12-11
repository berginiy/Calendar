import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { ManagerMonthBoard } from './ManagerMonthBoard'
import { managerApi, managerTasksApi, teamApi } from '../../api/endpoints'
import type { CalendarDay, Task, TeamDay } from '../../types/api'

vi.mock('../../api/endpoints', () => ({
  teamApi: { get: vi.fn() },
  managerApi: { remoteReports: vi.fn() },
  managerTasksApi: { list: vi.fn() },
}))

const day = (date: string, over: Partial<CalendarDay> = {}): CalendarDay => ({
  date, workingDay: true, capacity: 10, occupied: 5, free: 5, occupancyLevel: 'FREE', myStatus: 'NONE', myRecordId: null,
  canBook: true, canRemote: true, canCancel: false, unavailableReason: null, ...over,
})
const teamDay = (date: string, over: Partial<TeamDay> = {}): TeamDay => ({
  date, workingDay: true, office: 5, remote: 3, notSelected: 7, members: [], ...over,
})
const task = (id: number, date: string, status: Task['status']): Task => ({
  id, title: `T${id}`, description: null, assigneeId: 1, assigneeName: 'A', createdById: 1, createdByName: 'B',
  taskDate: date, dueTime: null, priority: 'NORMAL', status, createdAt: '', updatedAt: '',
  canEdit: true, canDelete: true, canChangeStatus: true,
})

const MONTH = dayjs('2026-11-01')
const days = [day('2026-11-02'), day('2026-11-03', { occupancyLevel: 'FULL', occupied: 10, free: 0 }),
  day('2026-11-07', { workingDay: false })]

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(teamApi.get).mockResolvedValue({
    visibility: 'FULL', totalEmployees: 15,
    days: [teamDay('2026-11-02'), teamDay('2026-11-03', { remote: 2, office: 10, notSelected: 3 }),
      teamDay('2026-11-07', { workingDay: false, office: 0, remote: 0, notSelected: 15 })],
  })
  vi.mocked(managerTasksApi.list).mockResolvedValue({
    progress: { total: 3, done: 1, inProgress: 1, todo: 1, percent: 33 },
    tasks: { content: [task(1, '2026-11-02', 'DONE'), task(2, '2026-11-02', 'TODO'), task(3, '2026-11-03', 'IN_PROGRESS')],
      page: 0, size: 200, totalElements: 3, totalPages: 1 },
  })
  vi.mocked(managerApi.remoteReports).mockResolvedValue([
    { userId: 1, userName: 'A', date: '2026-11-02', text: 'x', links: [], updatedAt: null },
  ])
})

function renderBoard(onSelect = vi.fn()) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={qc}><ManagerMonthBoard month={MONTH} days={days} onSelect={onSelect} /></QueryClientProvider>)
  return onSelect
}

describe('ManagerMonthBoard', () => {
  it('показывает по каждому дню офис, удалёнку, не выбравших, задачи и отчёты', async () => {
    renderBoard()
    const cell = await screen.findByRole('button', { name: /в офисе 5, удалённо 3, не выбрали 7/ })
    expect(within(cell).getByText('Офис 5')).toBeInTheDocument()
    expect(within(cell).getByText('Удалённо 3')).toBeInTheDocument()
    expect(within(cell).getByText('Не выбрали 7')).toBeInTheDocument()
    expect(within(cell).getByText('Места 5/10')).toBeInTheDocument()
    expect(await within(cell).findByText('Задачи 1/2')).toBeInTheDocument()
    expect(within(cell).getByText(/Отчёты 1\/3/)).toBeInTheDocument()
  })

  it('нерабочий день помечен как выходной и без счётчиков', async () => {
    renderBoard()
    const off = await screen.findByRole('button', { name: /нерабочий день/ })
    expect(within(off).getByText('Выходной')).toBeInTheDocument()
    expect(within(off).queryByText(/Офис/)).not.toBeInTheDocument()
  })

  it('клик по дню передаёт его наверх', async () => {
    const onSelect = renderBoard()
    await userEvent.click(await screen.findByRole('button', { name: /в офисе 5, удалённо 3, не выбрали 7/ }))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-11-02' }))
  })

  it('итоги месяца: задачи и отчёты', async () => {
    renderBoard()
    expect(await screen.findByText('из 3')).toBeInTheDocument() // задач в месяце
    expect(screen.getByText('из 5')).toBeInTheDocument() // удалённых дней: 3 + 2
  })

  it('читает все страницы задач', async () => {
    vi.mocked(managerTasksApi.list)
      .mockResolvedValueOnce({ progress: { total: 2, done: 0, inProgress: 0, todo: 2, percent: 0 },
        tasks: { content: [task(1, '2026-11-02', 'TODO')], page: 0, size: 200, totalElements: 2, totalPages: 2 } })
      .mockResolvedValueOnce({ progress: { total: 2, done: 0, inProgress: 0, todo: 2, percent: 0 },
        tasks: { content: [task(2, '2026-11-02', 'TODO')], page: 1, size: 200, totalElements: 2, totalPages: 2 } })
    renderBoard()
    expect(await screen.findByText('Задачи 0/2')).toBeInTheDocument()
    expect(managerTasksApi.list).toHaveBeenCalledTimes(2)
  })
})
