import { useEffect, useMemo, useState } from 'react'
import { Tour, type TourProps } from 'antd'
import { LESSONS } from './lessons'
import { START_TOUR_EVENT, isTourDone, markTourDone } from './tour'
import { BrandMark } from '../../components/DeskMeter'

type TargetFn = () => HTMLElement

function find(selector: string): TargetFn {
  return (() => document.querySelector<HTMLElement>(selector)) as TargetFn
}

function menuItem(route: string): TargetFn {
  return find(`[data-menu-id$="${route}"]`)
}


export function ManagerTour({ userId }: { userId: number }) {
  const [open, setOpen] = useState(() => !isTourDone(userId))

  useEffect(() => {
    const start = () => setOpen(true)
    window.addEventListener(START_TOUR_EVENT, start)
    return () => window.removeEventListener(START_TOUR_EVENT, start)
  }, [])

  const steps = useMemo<TourProps['steps']>(() => {
    const lessons = LESSONS.map((l) => ({
      title: l.title,
      description: (
        <div>
          <p style={{ margin: '0 0 6px' }}>{l.summary}</p>
          <ol style={{ margin: 0, paddingInlineStart: 18 }}>
            {l.steps.slice(0, 3).map((s) => <li key={s}>{s}</li>)}
          </ol>
        </div>
      ),
      cover: <l.Illustration />,
      target: l.route ? menuItem(l.route) : find('[aria-label="Меню профиля"]'),
    }))
    return [
      {
        title: 'Добро пожаловать в OfficeFlow',
        description: 'Это короткая экскурсия по всем разделам руководителя. Её можно закрыть в любой момент и запустить снова на странице «Обучение».',
        cover: <div className="help-welcome"><BrandMark size={44} /></div>,
        target: null,
      },
      ...lessons,
      {
        title: 'Готово',
        description: 'Подробные уроки по каждому разделу собраны на странице «Обучение» в меню слева. Хорошей работы!',
        target: menuItem('/manager/help'),
      },
    ]
  }, [])

  const close = () => {
    markTourDone(userId)
    setOpen(false)
  }

  return (
    <Tour open={open} steps={steps} onClose={close} onFinish={close} zIndex={2000}
      indicatorsRender={(current, total) => <span>{current + 1} / {total}</span>} />
  )
}
