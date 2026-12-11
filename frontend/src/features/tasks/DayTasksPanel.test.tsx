import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App as AntApp } from 'antd'
import { DayTasksPanel } from './DayTasksPanel'
import { tasksApi } from '../../api/endpoints'
import type { DayTasks, Task } from '../../types/api'

vi.mock('../../api/endpoints', () => ({
  tasksApi: { day: vi.fn(), range: vi.fn(), create: vi.fn(), update: vi.fn(), setStatus: vi.fn(), remove: vi.fn() },
}))

const task = (id: number, over: Partial<Task> = {}): Task => ({
  id, title: `Задача ${id}`, description: null, assigneeId: 1, assigneeName: 'Айбек Асанов', createdById: 1,
  createdByName: 'Айбек Асанов', taskDate: '2026-11-23', dueTime: null, priority: 'NORMAL', status: 'TODO',
  createdAt: '', updatedAt: '', canEdit: true, canDelete: true, canChangeStatus: true, ...over,
})

const day = (tasks: Task[]): DayTasks => {
  const done = tasks.filter((t) => t.status === 'DONE').length
  return {
    date: '2026-11-23', tasks,
    progress: { total: tasks.length, done, inProgress: 0, todo: tasks.length - done, percent: tasks.length ? Math.round(done * 100 / tasks.length) : 0 },
  }
}

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<AntApp><QueryClientProvider client={qc}><DayTasksPanel date="2026-11-23" /></QueryClientProvider></AntApp>)
}

beforeEach(() => vi.clearAllMocks())

describe('DayTasksPanel', () => {
  it('запрашивает задачи именно выбранного дня и показывает прогресс', async () => {
    vi.mocked(tasksApi.day).mockResolvedValue(day([task(1, { status: 'DONE' }), task(2)]))
    renderPanel()
    expect(await screen.findByText('Выполнено 1 из 2')).toBeInTheDocument()
    expect(tasksApi.day).toHaveBeenCalledWith('2026-11-23')
    expect(screen.getByText('Задача 1')).toBeInTheDocument()
    expect(screen.getByText('Задача 2')).toBeInTheDocument()
  })

  it('пустой день показывает понятное сообщение', async () => {
    vi.mocked(tasksApi.day).mockResolvedValue(day([]))
    renderPanel()
    expect(await screen.findByText('Задач на этот день пока нет')).toBeInTheDocument()
    expect(screen.getByText('На этот день задач нет')).toBeInTheDocument()
  })

  it('отмечает задачу выполненной', async () => {
    vi.mocked(tasksApi.day).mockResolvedValue(day([task(7)]))
    vi.mocked(tasksApi.setStatus).mockResolvedValue(task(7, { status: 'DONE' }))
    renderPanel()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Выполнено: Задача 7' }))
    await waitFor(() => expect(tasksApi.setStatus).toHaveBeenCalledWith(7, 'DONE'))
  })

  it('создаёт задачу на выбранный день', async () => {
    vi.mocked(tasksApi.day).mockResolvedValue(day([]))
    vi.mocked(tasksApi.create).mockResolvedValue(task(9))
    renderPanel()
    await userEvent.click(await screen.findByRole('button', { name: /Добавить задачу/ }))
    await userEvent.type(await screen.findByRole('textbox', { name: 'Название' }), 'Позвонить клиенту')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(tasksApi.create).toHaveBeenCalledTimes(1))
    expect(vi.mocked(tasksApi.create).mock.calls[0][0]).toMatchObject({
      title: 'Позвонить клиенту', taskDate: '2026-11-23', priority: 'NORMAL',
    })
  })

  it('не отправляет форму с пустым названием', async () => {
    vi.mocked(tasksApi.day).mockResolvedValue(day([]))
    renderPanel()
    await userEvent.click(await screen.findByRole('button', { name: /Добавить задачу/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Сохранить' }))
    expect(await screen.findByText('Укажите название задачи')).toBeInTheDocument()
    expect(tasksApi.create).not.toHaveBeenCalled()
  })

  it('задачу, назначенную руководителем, сотрудник может править, удалять и отмечать', async () => {
    vi.mocked(tasksApi.day).mockResolvedValue(day([
      task(3, { createdById: 99, createdByName: 'Руководитель' }),
    ]))
    renderPanel()
    expect(await screen.findByText('Назначил: Руководитель')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Изменить' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Удалить' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Выполнено: Задача 3' })).toBeEnabled()
  })

  it('кнопки действий зависят от прав, которые вернул сервер', async () => {
    vi.mocked(tasksApi.day).mockResolvedValue(day([task(4, { canEdit: false, canDelete: false })]))
    renderPanel()
    expect(await screen.findByText('Задача 4')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Изменить' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument()
  })

  it('показывает ошибку загрузки с повтором', async () => {
    vi.mocked(tasksApi.day).mockRejectedValue(new Error('x'))
    renderPanel()
    expect(await screen.findByRole('button', { name: 'Повторить' })).toBeInTheDocument()
  })
})
