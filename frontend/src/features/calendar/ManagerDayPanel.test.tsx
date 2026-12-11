import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App as AntApp } from 'antd'
import { ManagerDayPanel } from './ManagerDayPanel'
import { managerApi, managerTasksApi, teamApi } from '../../api/endpoints'
import type { Task, TeamResponse } from '../../types/api'

vi.mock('../../api/endpoints', () => ({
  teamApi: { get: vi.fn() },
  managerApi: { setPresence: vi.fn() },
  managerTasksApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}))

const DATE = '2026-11-30'
const team: TeamResponse = {
  visibility: 'FULL', totalEmployees: 3,
  days: [{
    date: DATE, workingDay: true, office: 1, remote: 1, notSelected: 1,
    members: [
      { userId: 2, fullName: 'Борис Сидоров', status: 'REMOTE' },
      { userId: 1, fullName: 'Анна Петрова', status: 'OFFICE' },
      { userId: 3, fullName: 'Вера Орлова', status: 'NONE' },
    ],
  }],
}
const task = (id: number, assigneeId: number, status: Task['status'], title = `Задача ${id}`): Task => ({
  id, title, description: null, assigneeId, assigneeName: 'X', createdById: 9, createdByName: 'Рук',
  taskDate: DATE, dueTime: null, priority: 'NORMAL', status, createdAt: '', updatedAt: '',
  canEdit: true, canDelete: true, canChangeStatus: true,
})
const tasksResponse = (content: Task[]) => ({
  progress: { total: content.length, done: 0, inProgress: 0, todo: 0, percent: 0 },
  tasks: { content, page: 0, size: 200, totalElements: content.length, totalPages: 1 },
})

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<AntApp><QueryClientProvider client={qc}><ManagerDayPanel date={DATE} /></QueryClientProvider></AntApp>)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(teamApi.get).mockResolvedValue(team)
  vi.mocked(managerTasksApi.list).mockResolvedValue(tasksResponse([
    task(1, 1, 'DONE'), task(2, 1, 'IN_PROGRESS'), task(3, 1, 'TODO'), task(4, 2, 'TODO', 'Чужая'),
  ]))
})

const openAnna = async () => {
  renderPanel()
  await userEvent.click(await screen.findByRole('button', { name: 'Открыть задачи: Анна Петрова' }))
}

describe('ManagerDayPanel', () => {
  it('показывает всех сотрудников со статусом и счётчиком задач', async () => {
    renderPanel()
    expect(await screen.findByText('Анна Петрова')).toBeInTheDocument()
    expect(screen.getByText('Борис Сидоров')).toBeInTheDocument()
    expect(screen.getByText('Вера Орлова')).toBeInTheDocument()
    expect(screen.getByText('В офисе')).toBeInTheDocument()
    expect(screen.getByText('Удалённо')).toBeInTheDocument()
    expect(screen.getByText('Задачи: 1/3')).toBeInTheDocument()
    expect(screen.getByText('Задач нет')).toBeInTheDocument()
    expect(teamApi.get).toHaveBeenCalledWith(DATE, DATE)
  })

  it('фильтрует сотрудников по статусу', async () => {
    renderPanel()
    await userEvent.click(await screen.findByText('Удалённо (1)'))
    expect(screen.getByText('Борис Сидоров')).toBeInTheDocument()
    expect(screen.queryByText('Анна Петрова')).not.toBeInTheDocument()
  })

  it('по нажатию открывает только задачи этого сотрудника', async () => {
    await openAnna()
    expect(await screen.findByText('Задача 1')).toBeInTheDocument()
    expect(screen.getByText('Задача 3')).toBeInTheDocument()
    expect(screen.queryByText('Чужая')).not.toBeInTheDocument()
    expect(screen.getByText('Выполнено')).toBeInTheDocument()
    expect(screen.getByText('В работе')).toBeInTheDocument()
    expect(screen.getByText('К выполнению')).toBeInTheDocument()
  })

  it('чекбоксы выбирают задачи, «Выбрать все» выбирает все', async () => {
    await openAnna()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Выбрать задачу: Задача 1' }))
    expect(screen.getByText('Выбрано: 1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Выбрать все' }))
    expect(screen.getByText('Выбрано: 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Выбрать все' }))
    expect(screen.getByText('Выбрано: 0')).toBeInTheDocument()
  })

  it('массово удаляет выбранные задачи', async () => {
    vi.mocked(managerTasksApi.remove).mockResolvedValue(undefined)
    await openAnna()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Выбрать задачу: Задача 1' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Выбрать задачу: Задача 3' }))
    await userEvent.click(screen.getByRole('button', { name: 'Удалить выбранные' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Удалить' }))
    await waitFor(() => expect(managerTasksApi.remove).toHaveBeenCalledTimes(2))
    expect(managerTasksApi.remove).toHaveBeenCalledWith(1)
    expect(managerTasksApi.remove).toHaveBeenCalledWith(3)
  })

  it('добавляет задачу сотруднику на выбранный день', async () => {
    vi.mocked(managerTasksApi.create).mockResolvedValue(task(10, 1, 'TODO', 'Новая'))
    await openAnna()
    await userEvent.click(await screen.findByRole('button', { name: /Добавить задачу/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Название' }), 'Новая')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(managerTasksApi.create).toHaveBeenCalledWith(expect.objectContaining({
      assigneeId: 1, title: 'Новая', taskDate: DATE, priority: 'NORMAL', status: 'TODO',
    })))
  })

  it('редактирует существующую задачу и удаляет одну задачу', async () => {
    vi.mocked(managerTasksApi.update).mockResolvedValue(task(3, 1, 'TODO', 'Правка'))
    vi.mocked(managerTasksApi.remove).mockResolvedValue(undefined)
    await openAnna()
    await userEvent.click(await screen.findByRole('button', { name: 'Изменить задачу: Задача 3' }))
    const dialog = await screen.findByRole('dialog')
    const title = within(dialog).getByRole('textbox', { name: 'Название' })
    await userEvent.clear(title)
    await userEvent.type(title, 'Правка')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(managerTasksApi.update).toHaveBeenCalledWith(3, expect.objectContaining({
      assigneeId: 1, title: 'Правка', taskDate: DATE })))

    await userEvent.click(screen.getByRole('button', { name: 'Удалить задачу: Задача 1' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Удалить' }))
    await waitFor(() => expect(managerTasksApi.remove).toHaveBeenCalledWith(1))
  })

  it('кнопка «К списку» возвращает к сотрудникам', async () => {
    await openAnna()
    await userEvent.click(await screen.findByRole('button', { name: /К списку сотрудников/ }))
    expect(await screen.findByText('Борис Сидоров')).toBeInTheDocument()
  })

  it('руководитель отмечает присутствие сотрудника на выбранный день', async () => {
    vi.mocked(managerApi.setPresence).mockResolvedValue({ userId: 1, date: DATE, status: 'REMOTE', recordId: 11 })
    await openAnna()
    expect(await screen.findByRole('radio', { name: 'В офисе' })).toBeChecked()
    await userEvent.click(screen.getByText('Удалённо'))
    await waitFor(() => expect(managerApi.setPresence).toHaveBeenCalledWith({ userId: 1, date: DATE, status: 'REMOTE' }))
    expect(await screen.findByRole('radio', { name: 'Удалённо' })).toBeChecked()
  })

  it('если сервер отказал (например, мест нет), статус остаётся прежним', async () => {
    vi.mocked(managerApi.setPresence).mockRejectedValue(new Error('На выбранную дату свободных мест нет'))
    await openAnna()
    await userEvent.click(await screen.findByText('Удалённо'))
    await waitFor(() => expect(managerApi.setPresence).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('radio', { name: 'В офисе' })).toBeChecked()
  })

  it('статус одной задачи меняется прямо в строке', async () => {
    vi.mocked(managerTasksApi.update).mockResolvedValue(task(3, 1, 'DONE'))
    await openAnna()
    await userEvent.click(await screen.findByRole('combobox', { name: 'Статус задачи: Задача 3' }))
    const dropdown = document.querySelector('.ant-select-dropdown:not(.ant-select-dropdown-hidden)') as HTMLElement
    await userEvent.click(within(dropdown).getByTitle('Выполнено'))
    await waitFor(() => expect(managerTasksApi.update).toHaveBeenCalledWith(3, expect.objectContaining({
      assigneeId: 1, status: 'DONE', title: 'Задача 3', taskDate: DATE })))
  })
})
