import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App as AntApp } from 'antd'
import { ManagerRemoteWorkPage } from './ManagerRemoteWorkPage'
import { managerApi } from '../../api/endpoints'
import type { ManagerRemoteDay, QuotaPeriod, UserQuotaRow } from '../../types/api'

vi.mock('../../api/endpoints', () => ({
  managerApi: { remoteOnDate: vi.fn(), remoteReports: vi.fn(), remoteQuotas: vi.fn(), saveRemoteQuota: vi.fn() },
}))

const period = (used: number, limit: number | null, source: QuotaPeriod['source']): QuotaPeriod => ({
  from: '2026-11-30', to: '2026-12-06', used, limit, unlimited: limit === null,
  remaining: limit === null ? null : Math.max(0, limit - used), source,
})

const dayData: ManagerRemoteDay = {
  date: '2026-11-30', total: 2, submitted: 1,
  rows: [
    {
      userId: 1, userName: 'Анна Петрова', date: '2026-11-30', reportStatus: 'SUBMITTED',
      report: {
        id: 3, date: '2026-11-30', status: 'SUBMITTED', text: 'Разбор багов по релизу',
        links: ['https://jira.example.com/browse/B-7'], remoteDayActive: true, createdAt: '', updatedAt: '',
      },
    },
    { userId: 2, userName: 'Борис Сидоров', date: '2026-11-30', reportStatus: 'NOT_SUBMITTED', report: null },
  ],
}

const quotaRow = (over: Partial<UserQuotaRow> = {}): UserQuotaRow => ({
  userId: 1, userName: 'Анна Петрова', email: 'a@x.kg', enabled: true, individualWeekLimit: null, individualMonthLimit: null,
  week: period(1, 2, 'GLOBAL'), month: period(3, 8, 'GLOBAL'), ...over,
})

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<AntApp><QueryClientProvider client={qc}><ManagerRemoteWorkPage /></QueryClientProvider></AntApp>)
}

beforeEach(() => vi.clearAllMocks())

describe('ManagerRemoteWorkPage', () => {
  it('показывает удалённых сотрудников и открывает отчёт нажатием', async () => {
    vi.mocked(managerApi.remoteOnDate).mockResolvedValue(dayData)
    renderPage()
    expect(await screen.findByText('Анна Петрова')).toBeInTheDocument()
    expect(screen.getByText('Борис Сидоров')).toBeInTheDocument()
    expect(screen.getByText('Отчёт заполнен')).toBeInTheDocument()
    expect(screen.getByText('Отчёта нет')).toBeInTheDocument()

    await userEvent.click(screen.getByText('Анна Петрова'))
    expect(await screen.findByText('Разбор багов по релизу')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'https://jira.example.com/browse/B-7' })
    expect(link).toHaveAttribute('href', 'https://jira.example.com/browse/B-7')
    expect(link).toHaveAttribute('target', '_blank')

    await userEvent.click(screen.getByText('Борис Сидоров'))
    expect(await screen.findByText('Сотрудник ещё не заполнил отчёт на эту дату')).toBeInTheDocument()
  })

  it('пустой день объясняется понятным сообщением', async () => {
    vi.mocked(managerApi.remoteOnDate).mockResolvedValue({ date: '2026-11-30', total: 0, submitted: 0, rows: [] })
    renderPage()
    expect(await screen.findByText('На эту дату никто не работает удалённо')).toBeInTheDocument()
  })

  it('вкладка «Квоты»: меняет индивидуальную квоту сотрудника', async () => {
    vi.mocked(managerApi.remoteOnDate).mockResolvedValue(dayData)
    vi.mocked(managerApi.remoteQuotas).mockResolvedValue([
      quotaRow(),
      quotaRow({ userId: 2, userName: 'Борис Сидоров', individualWeekLimit: 3, week: period(0, 3, 'INDIVIDUAL') }),
    ])
    vi.mocked(managerApi.saveRemoteQuota).mockResolvedValue(quotaRow({ individualWeekLimit: 4 }))
    renderPage()
    await userEvent.click(await screen.findByRole('tab', { name: 'Квоты' }))
    expect(await screen.findByText('1 из 2, осталось 1 (общее правило)')).toBeInTheDocument()
    expect(screen.getByText('индивидуально')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Изменить квоту: Анна Петрова' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByRole('spinbutton', { name: /в неделю/ }), '4')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(managerApi.saveRemoteQuota).toHaveBeenCalledWith(1, { weekLimit: 4, monthLimit: null }))
  })
})
