import { useMemo, useState } from 'react'
import { App, Alert, Button, Card, Descriptions, Empty, List, Modal, Popconfirm, Space, Spin, Tabs, Tag, Typography } from 'antd'
import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { calendarApi, presenceApi, tasksApi } from '../../api/endpoints'
import { errorMessage } from '../../api/client'
import type { CalendarDay } from '../../types/api'
import { DATE_FMT, describeDay, formatDate, todayBishkek, type DayTone } from '../../utils/format'
import { DayTasksPanel } from '../tasks/DayTasksPanel'
import { RemoteQuotaCard } from '../remote-work/RemoteQuotaCard'
import { DeskMeter } from '../../components/DeskMeter'
import { TodayCard } from './TodayCard'
import { RemoteReportPanel } from '../remote-work/RemoteReportPanel'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const TONE_LABEL: Record<DayTone, string> = {
  free: 'Есть свободные места',
  almost: 'Почти заполнено',
  full: 'Мест нет',
  remote: 'Удалённо',
  office: 'В офисе',
  disabled: 'Недоступно / не выбрано',
}

export function CalendarPage() {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const [month, setMonth] = useState(() => dayjs(todayBishkek()).startOf('month'))
  const [selected, setSelected] = useState<CalendarDay | null>(null)
  // вкладка запоминается: если работаете с задачами, следующий день тоже откроется на «Задачах»
  const [tab, setTab] = useState<'presence' | 'tasks' | 'report'>('presence')

  const from = month.format(DATE_FMT)
  const to = month.endOf('month').format(DATE_FMT)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['calendar', from, to],
    queryFn: () => calendarApi.get(from, to),
  })

  // задачи месяца нужны только для счётчиков в ячейках; ошибка загрузки календарь не блокирует
  const tasksQuery = useQuery({
    queryKey: ['tasks', 'range', from, to],
    queryFn: () => tasksApi.range(from, to),
  })
  const tasksByDate = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>()
    for (const t of tasksQuery.data ?? []) {
      const e = map.get(t.taskDate) ?? { total: 0, done: 0 }
      e.total += 1
      if (t.status === 'DONE') e.done += 1
      map.set(t.taskDate, e)
    }
    return map
  }, [tasksQuery.data])

  // карточка «Сегодня» живёт отдельным запросом: она нужна, даже когда открыт другой месяц
  const today = todayBishkek()
  const todayQuery = useQuery({
    queryKey: ['calendar', today, today],
    queryFn: () => calendarApi.get(today, today),
  })
  const todayDay = todayQuery.data?.find((d) => d.date === today)

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['calendar'] })
    queryClient.invalidateQueries({ queryKey: ['my-stats'] })
    queryClient.invalidateQueries({ queryKey: ['remote-quota'] })
    queryClient.invalidateQueries({ queryKey: ['remote-report'] })
    queryClient.invalidateQueries({ queryKey: ['manager-remote'] })
    queryClient.invalidateQueries({ queryKey: ['team'] })
  }

  const run = useMutation({
    mutationFn: (a: { kind: 'book' | 'remote' | 'cancel'; day: CalendarDay }) => {
      const { kind, day } = a
      if (kind === 'book') return presenceApi.book(day.date)
      if (kind === 'remote') return presenceApi.remote(day.date)
      return day.myStatus === 'OFFICE'
        ? presenceApi.cancelBooking(day.myRecordId!)
        : presenceApi.cancelRemote(day.myRecordId!)
    },
    onSuccess: (_r, { kind, day }) => {
      message.success(
        kind === 'book' ? 'Место забронировано' : kind === 'remote' ? 'Удалённая работа отмечена' : 'Запись отменена',
      )
      setSelected(null)
      refresh()
      void day
    },
    onError: (e) => {
      message.error(errorMessage(e))
      refresh() // данные могли устареть (например, место заняли)
      setSelected(null)
    },
  })

  const cells = useMemo(() => {
    if (!data) return []
    const offset = (month.day() + 6) % 7 // неделя начинается с понедельника
    return [...Array<null>(offset).fill(null), ...data]
  }, [data, month])

  // выбранный день берём из свежих данных, чтобы модальное окно не показывало устаревшее
  const current = selected ? data?.find((d) => d.date === selected.date) ?? selected : null
  const myRecords = (data ?? []).filter((d) => d.myStatus !== 'NONE')

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
        <Typography.Title level={3} style={{ margin: 0, textTransform: 'capitalize' }}>
          {month.format('MMMM YYYY')}
        </Typography.Title>
        <Space>
          <Button icon={<LeftOutlined />} onClick={() => setMonth(month.subtract(1, 'month'))} aria-label="Предыдущий месяц" />
          <Button onClick={() => setMonth(dayjs(todayBishkek()).startOf('month'))}>Сегодня</Button>
          <Button icon={<RightOutlined />} onClick={() => setMonth(month.add(1, 'month'))} aria-label="Следующий месяц" />
        </Space>
      </Space>

      <TodayCard day={todayDay} loading={todayQuery.isLoading} busy={run.isPending}
        onBook={(d) => run.mutate({ kind: 'book', day: d })}
        onRemote={(d) => run.mutate({ kind: 'remote', day: d })}
        onCancel={(d) => run.mutate({ kind: 'cancel', day: d })}
        onReport={(d) => { setTab('report'); setSelected(d) }} />

      <RemoteQuotaCard />

      <div className="cal-legend" aria-label="Обозначения">
        {(Object.keys(TONE_LABEL) as DayTone[]).map((t) => (
          <span key={t} className={`tone-${t}`}>{TONE_LABEL[t]}</span>
        ))}
      </div>

      {error ? (
        <Alert type="error" showIcon message={errorMessage(error)}
          action={<Button size="small" onClick={() => refetch()}>Повторить</Button>} />
      ) : isLoading ? (
        <div style={{ textAlign: 'center', padding: 48 }}><Spin size="large" /></div>
      ) : (
        <div className="cal-grid" role="grid" aria-label="Календарь">
          {WEEKDAYS.map((w) => <div key={w} className="cal-head">{w}</div>)}
          {cells.map((d, i) => {
            if (!d) return <div key={`e${i}`} className="cal-empty" />
            const v = describeDay(d)
            const tk = tasksByDate.get(d.date)
            return (
              <button key={d.date} type="button" className={`cal-cell tone-${v.tone}${d.date === today ? ' is-today' : ''}${d.date < today ? ' is-past' : ''}`}
                onClick={() => setSelected(d)}
                aria-label={`${formatDate(d.date)}. ${v.officeText}. ${v.statusText ?? TONE_LABEL[v.tone]}${tk ? `. Задачи: выполнено ${tk.done} из ${tk.total}` : ''}`}>
                <span className="cell-top">
                  <span className="num">{dayjs(d.date).date()}</span>
                  {d.myStatus === 'OFFICE' && <span className="chip chip-office">В офисе</span>}
                  {d.myStatus === 'REMOTE' && <span className="chip chip-remote">Удалённо</span>}
                </span>
                {d.workingDay && (
                  <>
                    <DeskMeter occupied={d.occupied} capacity={d.capacity}
                      level={d.free === 0 ? 'full' : d.occupancyLevel === 'ALMOST_FULL' ? 'almost' : 'free'} />
                    <span className="line line-long">{d.free > 0 ? `Свободно ${d.free} из ${d.capacity}` : 'Мест нет'}</span>
                    <span className="line line-short" aria-hidden="true">{d.free} св.</span>
                  </>
                )}
                {tk && <span className="line task-line">Задачи {tk.done}/{tk.total}</span>}
              </button>
            )
          })}
        </div>
      )}

      <Card title="Мои записи в этом месяце" size="small">
        {myRecords.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Записей пока нет" />
        ) : (
          <List size="small" dataSource={myRecords} renderItem={(d) => (
            <List.Item>
              <Space>
                <span>{formatDate(d.date)}</span>
                <Tag color={d.myStatus === 'OFFICE' ? 'purple' : 'blue'}>
                  {d.myStatus === 'OFFICE' ? 'В офисе' : 'Удалённо'}
                </Tag>
              </Space>
            </List.Item>
          )} />
        )}
      </Card>

      <Modal open={!!current} onCancel={() => setSelected(null)} footer={null} width={640}
        title={current ? formatDate(current.date) : ''} destroyOnClose>
        {current && (
          <Tabs activeKey={tab === 'report' && current.myStatus !== 'REMOTE' ? 'presence' : tab}
            onChange={(k) => setTab(k as 'presence' | 'tasks' | 'report')}
            items={[
              {
                key: 'presence',
                label: 'Присутствие',
                children: (
                  <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                    <Descriptions size="small" column={1} bordered>
                      <Descriptions.Item label="Офис">{describeDay(current).officeText.replace('Офис: ', '')}</Descriptions.Item>
                      <Descriptions.Item label="Мой статус">
                        {current.myStatus === 'OFFICE' ? 'В офисе' : current.myStatus === 'REMOTE' ? 'Удалённо' : 'Не выбран'}
                      </Descriptions.Item>
                    </Descriptions>
                    {current.myStatus === 'NONE' && (!current.canBook || !current.canRemote) && (
                      <Alert type="warning" showIcon message="Почему доступны не все действия"
                        description={
                          <ul style={{ margin: 0, paddingLeft: 18 }}>
                            {!current.canBook && (
                              <li>Бронирование места: {current.bookReason ?? current.unavailableReason ?? 'недоступно'}</li>
                            )}
                            {!current.canRemote && (
                              <li>Удалённая работа: {current.remoteReason ?? current.unavailableReason ?? 'недоступно'}</li>
                            )}
                          </ul>
                        } />
                    )}
                    <Space wrap>
                      {current.myStatus === 'NONE' && (
                        <>
                          <Button type="primary" disabled={!current.canBook} loading={run.isPending}
                            onClick={() => run.mutate({ kind: 'book', day: current })}>
                            Забронировать место
                          </Button>
                          <Button disabled={!current.canRemote} loading={run.isPending}
                            onClick={() => run.mutate({ kind: 'remote', day: current })}>
                            Работаю удалённо
                          </Button>
                        </>
                      )}
                      {current.myStatus !== 'NONE' && (
                        <Popconfirm title="Отменить запись?" okText="Отменить запись" cancelText="Назад"
                          disabled={!current.canCancel}
                          onConfirm={() => run.mutate({ kind: 'cancel', day: current })}>
                          <Button danger disabled={!current.canCancel} loading={run.isPending}>Отменить запись</Button>
                        </Popconfirm>
                      )}
                    </Space>
                    {current.myStatus !== 'NONE' && !current.canCancel && (
                      <Typography.Text type="secondary">{current.cancelReason ?? 'Срок отмены этой записи истёк.'}</Typography.Text>
                    )}
                  </Space>
                ),
              },
              ...(current.myStatus === 'REMOTE' ? [{
                key: 'report',
                label: 'Отчёт',
                children: <RemoteReportPanel date={current.date} />,
              }] : []),
              {
                key: 'tasks',
                label: tasksByDate.get(current.date) ? `Задачи (${tasksByDate.get(current.date)!.total})` : 'Задачи',
                children: <DayTasksPanel date={current.date} />,
              },
            ]} />
        )}
      </Modal>
    </Space>
  )
}
