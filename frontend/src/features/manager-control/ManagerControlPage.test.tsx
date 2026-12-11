import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App as AntApp } from 'antd'
import dayjs from 'dayjs'
import { ManagerControlPage } from './ManagerControlPage'
import { calendarApi, managerApi, managerTasksApi, teamApi } from '../../api/endpoints'
import { todayBishkek } from '../../utils/format'

vi.mock('../../api/endpoints', () => ({
  calendarApi: { get: vi.fn() },
  teamApi: { get: vi.fn() },
  managerApi: { remoteReports: vi.fn() },
  managerTasksApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}))

const today = todayBishkek()

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(calendarApi.get).mockResolvedValue([{
    date: today, workingDay: true, capacity: 10, occupied: 1, free: 9, occupancyLevel: 'FREE', myStatus: 'NONE',
    myRecordId: null, canBook: true, canRemote: true, canCancel: false, unavailableReason: null,
  }])
  vi.mocked(teamApi.get).mockResolvedValue({
    visibility: 'FULL', totalEmployees: 2,
    days: [{
      date: today, workingDay: true, office: 1, remote: 0, notSelected: 1,
      members: [{ userId: 5, fullName: 'Айбек Асанов', status: 'OFFICE' }, { userId: 6, fullName: 'Мария Иванова', status: 'NONE' }],
    }],
  })
  vi.mocked(managerTasksApi.list).mockResolvedValue({
    progress: { total: 0, done: 0, inProgress: 0, todo: 0, percent: 0 },
    tasks: { content: [], page: 0, size: 200, totalElements: 0, totalPages: 0 },
  })
  vi.mocked(managerApi.remoteReports).mockResolvedValue([])
})

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<AntApp><QueryClientProvider client={qc}><ManagerControlPage /></QueryClientProvider></AntApp>)
}

describe('ManagerControlPage', () => {
  it('показывает панель месяца и открывает сотрудников выбранного дня', async () => {
    renderPage()
    expect(await screen.findByText(new RegExp(`Контроль: ${dayjs(today).format('YYYY')}|Контроль:`))).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: /в офисе 1, удалённо 0, не выбрали 1/ }))
    expect(await screen.findByText('Айбек Асанов')).toBeInTheDocument()
    expect(screen.getByText('Мария Иванова')).toBeInTheDocument()
    expect(screen.getByText(/Сотрудники и задачи:/)).toBeInTheDocument()
  })
})
