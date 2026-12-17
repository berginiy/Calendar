import { useEffect, useMemo, useState } from 'react'
import { Tour, type TourProps } from 'antd'
import type { Lesson } from './lessons'
import { START_TOUR_EVENT, isTourDone, markTourDone } from './tour'
import { BrandMark } from '../../components/DeskMeter'

type TargetFn = () => HTMLElement

// antd просит функцию, возвращающую элемент; когда элемента нет (меню закрыто, другая страница), возвращаем null,
// и карточка встаёт по центру
function find(selector: string): TargetFn {
  return (() => document.querySelector<HTMLElement>(selector)) as TargetFn
}

function menuItem(route: string): TargetFn {
  return find(`[data-menu-id$="${route}"]`)
}

function targetFor(l: Lesson): TargetFn | null {
  if (l.centered) return null
  if (l.targetSelector) return find(l.targetSelector)
  if (l.route) return menuItem(l.route)
  return find('[aria-label="Меню профиля"]')
}

/**
 * Экскурсия по сайту: карточки с картинкой и описанием подсвечивают элементы по очереди. Набор уроков зависит от роли.
 * Запускается сама при первом входе и по кнопке «Запустить экскурсию» на странице «Обучение».
 */
export function OnboardingTour({ userId, lessons, welcome, helpRoute }: {
  userId: number
  lessons: Lesson[]
  welcome: string
  /** Адрес страницы «Обучение»: на неё указывает последний шаг. */
  helpRoute: string
}) {
  const [open, setOpen] = useState(() => !isTourDone(userId))

  useEffect(() => {
    const start = () => setOpen(true)
    window.addEventListener(START_TOUR_EVENT, start)
    return () => window.removeEventListener(START_TOUR_EVENT, start)
  }, [])

  const steps = useMemo<TourProps['steps']>(() => [
    {
      title: 'Добро пожаловать в OfficeFlow',
      description: welcome,
      cover: <div className="help-welcome"><BrandMark size={44} /></div>,
      target: null,
    },
    ...lessons.map((l) => ({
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
      target: targetFor(l),
    })),
    {
      title: 'Готово',
      description: 'Подробные уроки по каждому разделу собраны на странице «Обучение» в меню слева. Хорошей работы!',
      target: menuItem(helpRoute),
    },
  ], [lessons, welcome, helpRoute])

  const close = () => {
    markTourDone(userId)
    setOpen(false)
  }

  return (
    <Tour open={open} steps={steps} onClose={close} onFinish={close} zIndex={2000}
      indicatorsRender={(current, total) => <span>{current + 1} / {total}</span>} />
  )
}
