import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ManagerTour } from './ManagerTour'
import { HelpPage } from './HelpPage'
import { MemoryRouter } from 'react-router-dom'
import { START_TOUR_EVENT, isTourDone, markTourDone, tourDoneKey } from './tour'
import { LESSONS } from './lessons'

beforeEach(() => window.localStorage.clear())

describe('экскурсия руководителя', () => {
  it('при первом входе открывается сама и проходит все шаги', async () => {
    render(<ManagerTour userId={7} />)
    expect(await screen.findByText('Добро пожаловать в OfficeFlow')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Далее|Next/ }))
    expect(await screen.findByText(LESSONS[0].title)).toBeInTheDocument()
    expect(screen.getByText(`2 / ${LESSONS.length + 2}`)).toBeInTheDocument()
  })

  it('закрытие запоминается и экскурсия больше не навязывается', async () => {
    const { unmount } = render(<ManagerTour userId={7} />)
    await userEvent.click(await screen.findByRole('button', { name: /Закрыть|Close/ }))
    expect(isTourDone(7)).toBe(true)
    unmount()
    render(<ManagerTour userId={7} />)
    expect(screen.queryByText('Добро пожаловать в OfficeFlow')).not.toBeInTheDocument()
  })

  it('пройденная экскурсия запускается снова по событию', async () => {
    markTourDone(7)
    render(<ManagerTour userId={7} />)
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

describe('страница «Обучение»', () => {
  it('показывает уроки по всем разделам и кнопку запуска экскурсии', () => {
    render(<MemoryRouter><HelpPage /></MemoryRouter>)
    expect(screen.getByRole('button', { name: /Запустить экскурсию/ })).toBeInTheDocument()
    for (const l of LESSONS) expect(screen.getByText(new RegExp(l.title))).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Открыть раздел' })).toHaveLength(LESSONS.filter((l) => l.route).length)
  })

  it('кнопка запускает экскурсию', async () => {
    const handler = vi.fn()
    window.addEventListener(START_TOUR_EVENT, handler)
    render(<MemoryRouter><HelpPage /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: /Запустить экскурсию/ }))
    expect(handler).toHaveBeenCalledTimes(1)
    window.removeEventListener(START_TOUR_EVENT, handler)
  })
})
