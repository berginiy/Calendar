import { useMemo } from 'react'
import { Alert, Card, Col, Progress, Row, Spin, Statistic, Typography } from 'antd'
import { useQuery } from '@tanstack/react-query'
import dayjs, { type Dayjs } from 'dayjs'
import { managerApi, managerTasksApi, teamApi } from '../../api/endpoints'
import { errorMessage } from '../../api/client'
import type { CalendarDay, Task, TeamDay } from '../../types/api'
import { DATE_FMT, formatDate, todayBishkek } from '../../utils/format'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const MAX_TASK_PAGES = 10

interface TaskStat { total: number; done: number }

/** Все задачи месяца: сервер отдаёт не больше 200 за страницу, поэтому читаем страницы по очереди. */
async function loadMonthTasks(from: string, to: string): Promise<Task[]> {
  const all: Task[] = []
  for (let page = 0; page < MAX_TASK_PAGES; page += 1) {
    const res = await managerTasksApi.list({ from, to, page, size: 200 })
    all.push(...res.tasks.content)
    if (page + 1 >= res.tasks.totalPages) break
  }
  return all
}

function Legend() {
  return (
    <div className="mcal-legend" aria-label="Обозначения">
      <span><i className="sw sw-office" /> В офисе</span>
      <span><i className="sw sw-remote" /> Удалённо</span>
      <span><i className="sw sw-none" /> Не выбрали</span>
      <span><i className="sw sw-free" /> Мест достаточно</span>
      <span><i className="sw sw-almost" /> Почти заполнено</span>
      <span><i className="sw sw-full" /> Мест нет</span>
    </div>
  )
}

/**
 * Панель контроля для руководителя: по каждому дню месяца — сколько людей в офисе, удалённо и не выбрали,
 * заполненность мест, прогресс по задачам и сданные отчёты по удалёнке. Клик по дню открывает окно дня.
 */
export function ManagerMonthBoard({ month, days, onSelect }: {
  month: Dayjs
  days: CalendarDay[]
  onSelect: (d: CalendarDay) => void
}) {
  const from = month.format(DATE_FMT)
  const to = month.endOf('month').format(DATE_FMT)
  const today = todayBishkek()

  const team = useQuery({ queryKey: ['team', from, to], queryFn: () => teamApi.get(from, to) })
  const tasks = useQuery({ queryKey: ['manager-tasks', 'month', from, to], queryFn: () => loadMonthTasks(from, to) })
  const reports = useQuery({ queryKey: ['manager-remote', 'reports', from, to], queryFn: () => managerApi.remoteReports(from, to) })

  const teamByDate = useMemo(() => new Map<string, TeamDay>((team.data?.days ?? []).map((d) => [d.date, d])), [team.data])
  const taskByDate = useMemo(() => {
    const map = new Map<string, TaskStat>()
    for (const t of tasks.data ?? []) {
      const e = map.get(t.taskDate) ?? { total: 0, done: 0 }
      e.total += 1
      if (t.status === 'DONE') e.done += 1
      map.set(t.taskDate, e)
    }
    return map
  }, [tasks.data])
  const reportsByDate = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of reports.data ?? []) map.set(r.date, (map.get(r.date) ?? 0) + 1)
    return map
  }, [reports.data])

  const total = team.data?.totalEmployees ?? 0
  const todayTeam = teamByDate.get(today)
  const monthTasks = tasks.data ?? []
  const doneTasks = monthTasks.filter((t) => t.status === 'DONE').length
  const taskPercent = monthTasks.length ? Math.round((doneTasks * 100) / monthTasks.length) : 0
  const remoteDays = (team.data?.days ?? []).reduce((s, d) => s + d.remote, 0)
  const reportCount = reports.data?.length ?? 0
  const reportPercent = remoteDays ? Math.min(100, Math.round((reportCount * 100) / remoteDays)) : 0

  const offset = (month.day() + 6) % 7
  const cells: (CalendarDay | null)[] = [...Array<null>(offset).fill(null), ...days]

  return (
    <div className="mcal">
      <Row gutter={[12, 12]}>
        <Col xs={24} md={8}>
          <Card size="small" loading={team.isLoading} title="Сегодня">
            {todayTeam ? (
              <div className="mcal-kpi-today">
                <Statistic title="В офисе" value={todayTeam.office} valueStyle={{ color: '#531dab' }} />
                <Statistic title="Удалённо" value={todayTeam.remote} valueStyle={{ color: '#0958d9' }} />
                <Statistic title="Не выбрали" value={todayTeam.notSelected} valueStyle={{ color: '#8c8c8c' }} />
              </div>
            ) : (
              <Typography.Text type="secondary">Сегодняшний день вне выбранного месяца</Typography.Text>
            )}
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card size="small" loading={tasks.isLoading} title="Задачи месяца">
            {tasks.error ? <Typography.Text type="danger">Не загрузились</Typography.Text> : (
              <>
                <Statistic value={doneTasks} suffix={`из ${monthTasks.length}`} />
                <Progress percent={taskPercent} size="small" aria-label="Выполнено задач за месяц" />
              </>
            )}
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card size="small" loading={reports.isLoading || team.isLoading} title="Отчёты по удалёнке">
            {reports.error ? <Typography.Text type="danger">Не загрузились</Typography.Text> : (
              <>
                <Statistic value={reportCount} suffix={`из ${remoteDays}`} />
                <Progress percent={reportPercent} size="small" status={reportPercent < 100 && remoteDays > 0 ? 'active' : 'normal'}
                  aria-label="Сдано отчётов по удалённым дням" />
              </>
            )}
          </Card>
        </Col>
      </Row>

      <Legend />

      {team.error ? (
        <Alert type="error" showIcon message={errorMessage(team.error)} />
      ) : team.isLoading ? (
        <div style={{ textAlign: 'center', padding: 48 }}><Spin size="large" /></div>
      ) : (
        <div className="mcal-grid" role="grid" aria-label="Календарь руководителя">
          {WEEKDAYS.map((w) => <div key={w} className="mcal-head">{w}</div>)}
          {cells.map((d, i) => {
            if (!d) return <div key={`e${i}`} className="mcal-empty" />
            const t = teamByDate.get(d.date)
            const tk = taskByDate.get(d.date)
            const rep = reportsByDate.get(d.date) ?? 0
            const work = d.workingDay && !!t
            const level = (d.occupancyLevel ?? 'FREE').toLowerCase()
            const isToday = d.date === today
            const pct = (n: number) => (total > 0 ? `${(n * 100) / total}%` : '0%')
            const missing = t ? Math.max(0, t.remote - rep) : 0
            const label = [
              formatDate(d.date),
              work && t ? `в офисе ${t.office}, удалённо ${t.remote}, не выбрали ${t.notSelected}` : 'нерабочий день',
              `места ${d.occupied} из ${d.capacity}`,
              tk ? `задачи выполнено ${tk.done} из ${tk.total}` : 'задач нет',
              t && t.remote > 0 ? `отчётов ${Math.min(rep, t.remote)} из ${t.remote}` : '',
            ].filter(Boolean).join('. ')
            return (
              <button key={d.date} type="button" aria-label={label} onClick={() => onSelect(d)}
                className={`mcal-cell lvl-${level}${work ? '' : ' off'}${isToday ? ' today' : ''}`}>
                <span className="mcal-top">
                  <span className="mcal-num">{dayjs(d.date).date()}</span>
                  <span className="mcal-wd">{WEEKDAYS[(dayjs(d.date).day() + 6) % 7]}</span>
                  {isToday && <span className="mcal-today-tag">сегодня</span>}
                  {work && <span className="mcal-seats">Места {d.occupied}/{d.capacity}</span>}
                </span>
                {work && t ? (
                  <>
                    <span className="mcal-bar" aria-hidden="true">
                      <span className="b-office" style={{ width: pct(t.office) }} />
                      <span className="b-remote" style={{ width: pct(t.remote) }} />
                      <span className="b-none" style={{ width: pct(t.notSelected) }} />
                    </span>
                    <span className="mcal-counts">
                      <span className="c-office">Офис {t.office}</span>
                      <span className="c-remote">Удалённо {t.remote}</span>
                      <span className="c-none">Не выбрали {t.notSelected}</span>
                    </span>
                    {tk && (
                      <span className="mcal-line">
                        Задачи {tk.done}/{tk.total}
                        <span className="mcal-mini"><span style={{ width: `${(tk.done * 100) / tk.total}%` }} /></span>
                      </span>
                    )}
                    {t.remote > 0 && (
                      <span className={`mcal-line${missing > 0 ? ' warn' : ' ok'}`}>
                        Отчёты {Math.min(rep, t.remote)}/{t.remote}{missing > 0 ? ' — не все' : ''}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="mcal-off-text">Выходной</span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
