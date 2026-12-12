import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App as AntApp } from 'antd'
import { EmployeesPage } from './EmployeesPage'
import { employeeApi } from '../../api/endpoints'
import type { Employee } from '../../types/api'

vi.mock('../../api/endpoints', () => ({
  employeeApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), deactivate: vi.fn(), activate: vi.fn(), resetPassword: vi.fn() },
}))

const emp = (id: number, over: Partial<Employee> = {}): Employee => ({
  id, firstName: 'Айбек', lastName: 'Асанов', email: `e${id}@example.com`, role: 'EMPLOYEE', enabled: true,
  mustChangePassword: false, createdAt: '2026-12-01T00:00:00Z', ...over,
})

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<AntApp><QueryClientProvider client={qc}><EmployeesPage /></QueryClientProvider></AntApp>)
}

// в тестовой среде ширина экрана «узкая», поэтому показывается мобильный список карточек
describe('EmployeesPage на телефоне', () => {
  it('показывает сотрудников карточками с действиями рядом', async () => {
    vi.mocked(employeeApi.list).mockResolvedValue({
      content: [emp(1), emp(2, { lastName: 'Бекова', firstName: 'Бермет', enabled: false, role: 'MANAGER' })],
      page: 0, size: 20, totalElements: 2, totalPages: 1,
    })
    renderPage()
    const first = (await screen.findByText('Асанов Айбек')).closest('.ant-list-item') as HTMLElement
    expect(within(first).getByText('e1@example.com')).toBeInTheDocument()
    expect(within(first).getByText('Активен')).toBeInTheDocument()
    expect(within(first).getByRole('button', { name: 'Изменить' })).toBeInTheDocument()
    expect(within(first).getByRole('button', { name: 'Отключить' })).toBeInTheDocument()

    const second = screen.getByText('Бекова Бермет').closest('.ant-list-item') as HTMLElement
    expect(within(second).getByText('Отключён')).toBeInTheDocument()
    expect(within(second).getByText('Руководитель')).toBeInTheDocument()
    expect(within(second).getByRole('button', { name: 'Включить' })).toBeInTheDocument()
  })

  it('пустой список объясняется', async () => {
    vi.mocked(employeeApi.list).mockResolvedValue({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
    renderPage()
    expect(await screen.findByText('Сотрудники не найдены')).toBeInTheDocument()
  })
})
