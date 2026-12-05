import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App as AntApp } from 'antd'
import { RemoteReportPanel } from './RemoteReportPanel'
import { remoteWorkApi } from '../../api/endpoints'
import type { RemoteReport } from '../../types/api'

vi.mock('../../api/endpoints', () => ({
  remoteWorkApi: { quota: vi.fn(), report: vi.fn(), createReport: vi.fn(), updateReport: vi.fn() },
}))

const DATE = '2026-11-30'
const report = (over: Partial<RemoteReport> = {}): RemoteReport => ({
  id: null, date: DATE, status: 'NOT_SUBMITTED', text: '', links: [], remoteDayActive: true,
  createdAt: null, updatedAt: null, ...over,
})

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<AntApp><QueryClientProvider client={qc}><RemoteReportPanel date={DATE} /></QueryClientProvider></AntApp>)
}

beforeEach(() => vi.clearAllMocks())

describe('RemoteReportPanel', () => {
  it('показывает «не заполнен» и создаёт отчёт на выбранную дату', async () => {
    vi.mocked(remoteWorkApi.report).mockResolvedValue(report())
    vi.mocked(remoteWorkApi.createReport).mockResolvedValue(report({ id: 5, status: 'SUBMITTED', text: 'План' }))
    renderPanel()
    expect(await screen.findByText('Отчёт не заполнен')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: /Над чем планируете работать/ }), 'Подготовить релиз')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить отчёт' }))
    await waitFor(() => expect(remoteWorkApi.createReport).toHaveBeenCalledWith(
      { date: DATE, text: 'Подготовить релиз', links: [] }))
  })

  it('не отправляет пустой текст', async () => {
    vi.mocked(remoteWorkApi.report).mockResolvedValue(report())
    renderPanel()
    await userEvent.click(await screen.findByRole('button', { name: 'Сохранить отчёт' }))
    expect(await screen.findByText('Опишите планируемые задачи')).toBeInTheDocument()
    expect(remoteWorkApi.createReport).not.toHaveBeenCalled()
  })

  it('существующий отчёт редактируется через PUT', async () => {
    vi.mocked(remoteWorkApi.report).mockResolvedValue(
      report({ id: 9, status: 'SUBMITTED', text: 'Старый текст', links: ['https://jira.example.com/browse/A-1'] }))
    vi.mocked(remoteWorkApi.updateReport).mockResolvedValue(report({ id: 9, status: 'SUBMITTED', text: 'Новый' }))
    renderPanel()
    const box = await screen.findByDisplayValue('Старый текст')
    await userEvent.clear(box)
    await userEvent.type(box, 'Новый')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }))
    await waitFor(() => expect(remoteWorkApi.updateReport).toHaveBeenCalledWith(
      9, { text: 'Новый', links: ['https://jira.example.com/browse/A-1'] }))
    expect(remoteWorkApi.createReport).not.toHaveBeenCalled()
  })

  it('если удалённый день отменён, форма недоступна и объясняет почему', async () => {
    vi.mocked(remoteWorkApi.report).mockResolvedValue(report({ remoteDayActive: false }))
    renderPanel()
    expect(await screen.findByText(/только на день, отмеченный как удалённая работа/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Сохранить отчёт' })).toBeDisabled()
  })
})
