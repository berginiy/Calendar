import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { OnboardingTour } from './OnboardingTour'
import { EmployeeHelpPage, HelpPage } from './HelpPage'
import { START_TOUR_EVENT, isTourDone, markTourDone, tourDoneKey } from './tour'
import { EMPLOYEE_LESSONS, MANAGER_LESSONS } from './lessons'

beforeEach(() => window.localStorage.clear())

const mgrTour = (userId = 7) => (
  <OnboardingTour userId={userId} lessons={MANAGER_LESSONS} helpRoute="/manager/help" welcome="Экскурсия руководителя" />
)
const empTour = (userId = 7) => (
  <OnboardingTour userId={userId} lessons={EMPLOYEE_LESSONS} helpRoute="/help" welcome="Экскурсия сотрудника" />
)

describe('экскурсия', () => {
  it('руководитель: при первом входе открывается сама и проходит все шаги', async () => {
    render(mgrTour())
    expect(await screen.findByText('Добро пожаловать в OfficeFlow')).toBeInTheDocument()
    expect(screen.getByText('Экскурсия руководителя')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Далее|Next/ }))
    expect(await screen.findByText(MANAGER_LESSONS[0].title)).toBeInTheDocument()
    expect(screen.getByText(`2 / ${MANAGER_LESSONS.length + 2}`)).toBeInTheDocument()
  })

  it('сотрудник: свой набор шагов и своё приветствие', async () => {
    render(empTour())
    expect(await screen.findByText('Экскурсия сотрудника')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Далее|Next/ }))
    expect(await screen.findByText(EMPLOYEE_LESSONS[0].title)).toBeInTheDocument()
    expect(screen.getByText(`2 / ${EMPLOYEE_LESSONS.length + 2}`)).toBeInTheDocument()
    expect(screen.queryByText(MANAGER_LESSONS[2].title)).not.toBeInTheDocument()
  })

  it('закрытие запоминается и экскурсия больше не навязывается', async () => {
    const { unmount } = render(empTour())
    await userEvent.click(await screen.findByRole('button', { name: /Закрыть|Close/ }))
    expect(isTourDone(7)).toBe(true)
    unmount()
    render(empTour())
    expect(screen.queryByText('Добро пожаловать в OfficeFlow')).not.toBeInTheDocument()
  })

  it('пройденная экскурсия запускается снова по событию', async () => {
    markTourDone(7)
    render(empTour())
    expect(screen.queryByText('Добро пожаловать в OfficeFlow')).not.toBeInTheDocument()
    window.dispatchEvent(new Event(START_TOUR_EVENT))
    expect(await screen.findByText('Добро пожаловать в OfficeFlow')).toBeInTheDocument()
  })

  it('экскурсия запоминается отдельно для каждого пользователя', () => {
    markTourDone(1)
    expect(window.localStorage.getItem(tourDoneKey(1))).toBe('1')
    expect(isTourDone(2)).toBe(false)
  })
})

describe('страницы «Обучение»', () => {
  it('руководитель: уроки по всем разделам и кнопка запуска экскурсии', () => {
    render(<MemoryRouter><HelpPage /></MemoryRouter>)
    expect(screen.getByRole('button', { name: /Запустить экскурсию/ })).toBeInTheDocument()
    for (const l of MANAGER_LESSONS) expect(screen.getByText(new RegExp(l.title))).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Открыть раздел' })).toHaveLength(MANAGER_LESSONS.filter((l) => l.route).length)
  })

  it('сотрудник: свои уроки и ни одного руководительского', () => {
    render(<MemoryRouter><EmployeeHelpPage /></MemoryRouter>)
    for (const l of EMPLOYEE_LESSONS) expect(screen.getByText(new RegExp(l.title))).toBeInTheDocument()
    expect(screen.getByText(/Отчёт по удалённому дню/)).toBeInTheDocument()
    expect(screen.queryByText(/Контроль задач/)).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Открыть раздел' })).toHaveLength(EMPLOYEE_LESSONS.filter((l) => l.route).length)
  })

  it('кнопка запускает экскурсию', async () => {
    const handler = vi.fn()
    window.addEventListener(START_TOUR_EVENT, handler)
    render(<MemoryRouter><EmployeeHelpPage /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: /Запустить экскурсию/ }))
    expect(handler).toHaveBeenCalledTimes(1)
    window.removeEventListener(START_TOUR_EVENT, handler)
  })
})
