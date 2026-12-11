import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { StatsHubPage, TeamHubPage } from './HubPages'

vi.mock('../team/TeamPage', () => ({ TeamPage: () => <div>СТРАНИЦА КОМАНДЫ</div> }))
vi.mock('../employees/EmployeesPage', () => ({ EmployeesPage: () => <div>СТРАНИЦА СОТРУДНИКОВ</div> }))
vi.mock('../statistics/MyStatisticsPage', () => ({ MyStatisticsPage: () => <div>МОЯ СТАТИСТИКА</div> }))
vi.mock('../reports/ReportsPage', () => ({ ReportsPage: () => <div>ОТЧЁТЫ</div> }))
vi.mock('../analytics/AnalyticsPage', () => ({ AnalyticsPage: () => <div>АНАЛИТИКА</div> }))

describe('Объединённые разделы', () => {
  it('«Команда»: по умолчанию календарь команды, вкладка «Сотрудники» открывает список', async () => {
    render(<MemoryRouter><TeamHubPage /></MemoryRouter>)
    expect(await screen.findByText('СТРАНИЦА КОМАНДЫ')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Сотрудники' }))
    expect(await screen.findByText('СТРАНИЦА СОТРУДНИКОВ')).toBeInTheDocument()
  })

  it('«Статистика»: три вкладки, адрес ?tab= выбирает нужную', async () => {
    render(<MemoryRouter initialEntries={['/manager/stats?tab=analytics']}><StatsHubPage /></MemoryRouter>)
    expect(await screen.findByText('АНАЛИТИКА')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Отчёты' }))
    expect(await screen.findByText('ОТЧЁТЫ')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Моя статистика' })).toBeInTheDocument()
  })

  it('неизвестная вкладка в адресе открывает первую', async () => {
    render(<MemoryRouter initialEntries={['/manager/stats?tab=nope']}><StatsHubPage /></MemoryRouter>)
    expect(await screen.findByText('МОЯ СТАТИСТИКА')).toBeInTheDocument()
  })
})
