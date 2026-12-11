import { useMemo, useState } from 'react'
import {
  Alert, App, Button, Checkbox, Empty, Form, Input, List, Modal, Popconfirm, Progress, Segmented, Select, Space, Spin,
  Tag, TimePicker, Typography,
} from 'antd'
import { LeftOutlined, PlusOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Dayjs } from 'dayjs'
import { managerApi, managerTasksApi, teamApi, type ManagerTaskForm } from '../../api/endpoints'
import { errorMessage } from '../../api/client'
import type { MyStatus, Task, TaskPriority, TaskStatus, TeamMember } from '../../types/api'
import { PRIORITY_OPTIONS, PriorityTag, STATUS_OPTIONS, shortTime, toTime } from '../tasks/taskUi'

const PRESENCE_LABEL: Record<MyStatus, string> = { OFFICE: 'В офисе', REMOTE: 'Удалённо', NONE: 'Не отмечен' }
const PRESENCE_COLOR: Record<MyStatus, string> = { OFFICE: 'green', REMOTE: 'blue', NONE: 'default' }
type Filter = 'ALL' | MyStatus

interface FormValues {
  title: string
  description?: string
  dueTime?: Dayjs
  priority: TaskPriority
  status: TaskStatus
}

/** Тело запроса из существующей задачи: меняем только то, что нужно (например, статус). */
function toForm(t: Task, over: Partial<ManagerTaskForm> = {}): ManagerTaskForm {
  return {
    assigneeId: t.assigneeId, title: t.title, description: t.description ?? undefined, taskDate: t.taskDate,
    dueTime: t.dueTime ? t.dueTime.slice(0, 5) : undefined, priority: t.priority, status: t.status, ...over,
  }
}

/**
 * Панель руководителя в окне дня: все сотрудники с их статусом (офис / удалённо) →
 * задачи выбранного сотрудника с массовыми действиями, добавлением, правкой и удалением.
 */
export function ManagerDayPanel({ date }: { date: string }) {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const [form] = Form.useForm<FormValues>()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [member, setMember] = useState<TeamMember | null>(null)
  const [selected, setSelected] = useState<number[]>([])
  const [editing, setEditing] = useState<Task | 'new' | null>(null)

  const team = useQuery({ queryKey: ['team', date, date], queryFn: () => teamApi.get(date, date) })
  const tasks = useQuery({
    queryKey: ['manager-tasks', 'day', date],
    queryFn: () => managerTasksApi.list({ from: date, to: date, page: 0, size: 200 }),
  })

  const reload = () => {
    queryClient.invalidateQueries({ queryKey: ['manager-tasks'] })
    queryClient.invalidateQueries({ queryKey: ['tasks'] })
  }
  const fail = (e: unknown) => message.error(errorMessage(e))

  const members: TeamMember[] = useMemo(
    () => [...(team.data?.days[0]?.members ?? [])].sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru')),
    [team.data])
  const byUser = useMemo(() => {
    const map = new Map<number, Task[]>()
    for (const t of tasks.data?.tasks.content ?? []) map.set(t.assigneeId, [...(map.get(t.assigneeId) ?? []), t])
    return map
  }, [tasks.data])

  const counts = { OFFICE: 0, REMOTE: 0, NONE: 0 } as Record<MyStatus, number>
  members.forEach((m) => { counts[m.status] += 1 })

  // ---------------------------------------------------------------- мутации
  const save = useMutation({
    mutationFn: (v: FormValues) => {
      const body: ManagerTaskForm = {
        assigneeId: member!.userId, title: v.title.trim(), description: v.description?.trim() || undefined,
        taskDate: date, dueTime: v.dueTime ? v.dueTime.format('HH:mm') : undefined, priority: v.priority, status: v.status,
      }
      return editing === 'new' ? managerTasksApi.create(body) : managerTasksApi.update((editing as Task).id, body)
    },
    onSuccess: () => { message.success('Задача сохранена'); setEditing(null); reload() },
    onError: fail,
  })

  /** Отметка присутствия за сотрудника: сервер проверяет места, квоту и рабочий день и при отказе ничего не меняет. */
  const setPresence = useMutation({
    mutationFn: (status: MyStatus) => managerApi.setPresence({ userId: member!.userId, date, status }),
    onSuccess: (res) => {
      message.success('Отметка обновлена')
      setMember((m) => (m ? { ...m, status: res.status } : m))
      for (const key of ['team', 'calendar', 'remote-quota', 'manager-remote', 'my-stats']) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
    },
    onError: fail,
  })

  /** Быстрая смена статуса одной задачи прямо в строке. */
  const setTaskStatus = useMutation({
    mutationFn: ({ task, status }: { task: Task; status: TaskStatus }) =>
      managerTasksApi.update(task.id, toForm(task, { status })),
    onSuccess: () => reload(),
    onError: fail,
  })

  const remove = useMutation({
    mutationFn: (id: number) => managerTasksApi.remove(id),
    onSuccess: (_r, id) => { message.success('Задача удалена'); setSelected((s) => s.filter((x) => x !== id)); reload() },
    onError: fail,
  })

  /** Массовые операции: отдельные запросы, ошибки собираем и показываем одним сообщением. */
  const bulk = useMutation({
    mutationFn: async (op: { kind: 'status'; status: TaskStatus; items: Task[] } | { kind: 'delete'; items: Task[] }) => {
      const results = await Promise.allSettled(op.items.map((t) =>
        op.kind === 'status' ? managerTasksApi.update(t.id, toForm(t, { status: op.status })) : managerTasksApi.remove(t.id)))
      const failed = results.filter((r) => r.status === 'rejected').length
      return { failed, total: op.items.length, kind: op.kind }
    },
    onSuccess: ({ failed, total, kind }) => {
      if (failed === 0) message.success(kind === 'delete' ? `Удалено задач: ${total}` : `Статус обновлён у задач: ${total}`)
      else message.warning(`Не удалось обработать задач: ${failed} из ${total}. Обновите список и повторите`)
      setSelected([])
      reload()
    },
    onError: fail,
  })

  const open = (target: Task | 'new') => {
    setEditing(target)
    form.resetFields()
    if (target === 'new') form.setFieldsValue({ priority: 'NORMAL', status: 'TODO' })
    else form.setFieldsValue({
      title: target.title, description: target.description ?? undefined, dueTime: toTime(target.dueTime),
      priority: target.priority, status: target.status,
    })
  }

  // ---------------------------------------------------------------- загрузка и ошибки
  if (team.isLoading || tasks.isLoading) return <div style={{ textAlign: 'center', padding: 24 }}><Spin /></div>
  const err = team.error ?? tasks.error
  if (err) {
    return (
      <Alert type="error" showIcon message={errorMessage(err)}
        action={<Button size="small" onClick={() => { team.refetch(); tasks.refetch() }}>Повторить</Button>} />
    )
  }

  // ---------------------------------------------------------------- задачи сотрудника
  if (member) {
    const list = byUser.get(member.userId) ?? []
    const ids = list.map((t) => t.id)
    const chosen = selected.filter((id) => ids.includes(id))
    const chosenTasks = list.filter((t) => chosen.includes(t.id))
    const done = list.filter((t) => t.status === 'DONE').length
    const percent = list.length ? Math.round((done * 100) / list.length) : 0

    return (
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <Button icon={<LeftOutlined />} onClick={() => { setMember(null); setSelected([]) }}>К списку сотрудников</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>Добавить задачу</Button>
        </Space>
        <Space wrap>
          <Typography.Title level={5} style={{ margin: 0 }}>{member.fullName}</Typography.Title>
        </Space>
        <div>
          <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>Где работает в этот день</Typography.Text>
          <Segmented<MyStatus> value={member.status} disabled={setPresence.isPending} aria-label="Где работает сотрудник"
            onChange={(status) => setPresence.mutate(status)}
            options={[
              { value: 'OFFICE', label: PRESENCE_LABEL.OFFICE },
              { value: 'REMOTE', label: PRESENCE_LABEL.REMOTE },
              { value: 'NONE', label: PRESENCE_LABEL.NONE },
            ]} />
        </div>
        <Progress percent={percent} aria-label="Прогресс по задачам дня" format={() => `${done} из ${list.length}`} />

        {list.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="На этот день задач нет" />
        ) : (
          <>
            <Typography.Text type="secondary" style={{ display: 'block' }}>
              Статус задачи меняется в списке справа от названия. Галочки нужны, чтобы выбрать несколько задач сразу.
            </Typography.Text>
            <Space wrap>
              <Checkbox checked={chosen.length === list.length} indeterminate={chosen.length > 0 && chosen.length < list.length}
                onChange={(e) => setSelected(e.target.checked ? ids : [])}>Выбрать все</Checkbox>
              <Typography.Text type="secondary">Выбрано: {chosen.length}</Typography.Text>
              {chosen.length > 0 && (
                <>
                  <Select placeholder="Сменить статус" style={{ width: 170 }} options={STATUS_OPTIONS} value={null as never}
                    disabled={bulk.isPending}
                    onChange={(status: TaskStatus) => bulk.mutate({ kind: 'status', status, items: chosenTasks })} />
                  <Popconfirm title={`Удалить выбранные задачи (${chosen.length})?`} okText="Удалить" cancelText="Назад"
                    okButtonProps={{ danger: true }} onConfirm={() => bulk.mutate({ kind: 'delete', items: chosenTasks })}>
                    <Button danger loading={bulk.isPending}>Удалить выбранные</Button>
                  </Popconfirm>
                </>
              )}
            </Space>
            <List bordered dataSource={list} renderItem={(t) => (
              <List.Item key={t.id} actions={[
                <Button key="e" size="small" onClick={() => open(t)} aria-label={`Изменить задачу: ${t.title}`}>Изменить</Button>,
                <Popconfirm key="d" title="Удалить задачу?" okText="Удалить" cancelText="Назад" okButtonProps={{ danger: true }}
                  onConfirm={() => remove.mutate(t.id)}>
                  <Button size="small" danger aria-label={`Удалить задачу: ${t.title}`}>Удалить</Button>
                </Popconfirm>,
              ]}>
                <Space align="start" style={{ width: '100%' }}>
                  <Checkbox checked={chosen.includes(t.id)} aria-label={`Выбрать задачу: ${t.title}`}
                    onChange={(e) => setSelected(e.target.checked ? [...chosen, t.id] : chosen.filter((x) => x !== t.id))} />
                  <div style={{ minWidth: 0 }}>
                    <Typography.Text strong style={{ wordBreak: 'break-word' }}>{t.title}</Typography.Text>
                    {t.description && (
                      <div><Typography.Text type="secondary" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{t.description}</Typography.Text></div>
                    )}
                    <Space wrap size={4} style={{ marginTop: 4 }}>
                      <Select size="small" value={t.status} options={STATUS_OPTIONS} style={{ width: 150 }}
                        aria-label={`Статус задачи: ${t.title}`} disabled={setTaskStatus.isPending}
                        onChange={(status: TaskStatus) => setTaskStatus.mutate({ task: t, status })} />
                      <PriorityTag priority={t.priority} />
                      {t.dueTime && <Tag>{shortTime(t.dueTime)}</Tag>}
                    </Space>
                  </div>
                </Space>
              </List.Item>
            )} />
          </>
        )}

        <Modal open={editing !== null} destroyOnClose forceRender onCancel={() => setEditing(null)}
          title={editing === 'new' ? `Новая задача: ${member.fullName}` : 'Редактирование задачи'}
          okText="Сохранить" cancelText="Отмена" confirmLoading={save.isPending}
          onOk={() => form.validateFields().then((v) => save.mutate(v)).catch(() => undefined)}>
          <Form<FormValues> form={form} layout="vertical" requiredMark={false}>
            <Form.Item name="title" label="Название"
              rules={[{ required: true, whitespace: true, message: 'Укажите название задачи' }, { max: 200, message: 'Не длиннее 200 символов' }]}>
              <Input />
            </Form.Item>
            <Form.Item name="description" label="Описание" rules={[{ max: 2000, message: 'Не длиннее 2000 символов' }]}>
              <Input.TextArea rows={3} />
            </Form.Item>
            <Space wrap>
              <Form.Item name="dueTime" label="Время"><TimePicker format="HH:mm" minuteStep={5} /></Form.Item>
              <Form.Item name="priority" label="Приоритет"><Select options={PRIORITY_OPTIONS} style={{ width: 140 }} /></Form.Item>
              <Form.Item name="status" label="Статус"><Select options={STATUS_OPTIONS} style={{ width: 150 }} /></Form.Item>
            </Space>
          </Form>
        </Modal>
      </Space>
    )
  }

  // ---------------------------------------------------------------- список сотрудников
  const shown = members.filter((m) => filter === 'ALL' || m.status === filter)
  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {team.data && !team.data.days[0]?.workingDay && <Alert type="info" showIcon message="Нерабочий день" />}
      <Segmented<Filter> block value={filter} onChange={setFilter} options={[
        { value: 'ALL', label: `Все (${members.length})` },
        { value: 'OFFICE', label: `Офис (${counts.OFFICE})` },
        { value: 'REMOTE', label: `Удалённо (${counts.REMOTE})` },
        { value: 'NONE', label: `Не выбрали (${counts.NONE})` },
      ]} />
      {shown.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Сотрудников нет" />
      ) : (
        <List bordered dataSource={shown} renderItem={(m) => {
          const mine = byUser.get(m.userId) ?? []
          const done = mine.filter((t) => t.status === 'DONE').length
          return (
            <List.Item key={m.userId} style={{ padding: 0 }}>
              <Button type="text" block aria-label={`Открыть задачи: ${m.fullName}`} onClick={() => setMember(m)}
                style={{ height: 'auto', padding: '10px 16px', textAlign: 'left' }}>
                <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
                  <Space wrap>
                    <b>{m.fullName}</b>
                    <Tag color={PRESENCE_COLOR[m.status]}>{PRESENCE_LABEL[m.status]}</Tag>
                  </Space>
                  <Typography.Text type="secondary">{mine.length ? `Задачи: ${done}/${mine.length}` : 'Задач нет'}</Typography.Text>
                </Space>
              </Button>
            </List.Item>
          )
        }} />
      )}
    </Space>
  )
}
