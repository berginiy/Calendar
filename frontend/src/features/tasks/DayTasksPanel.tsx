import { useState } from 'react'
import {
  Alert, App, Button, Checkbox, DatePicker, Empty, Form, Input, List, Modal, Popconfirm, Progress, Select, Space,
  Spin, TimePicker, Typography,
} from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import dayjs, { type Dayjs } from 'dayjs'
import { tasksApi, type TaskForm } from '../../api/endpoints'
import { errorMessage } from '../../api/client'
import type { Task, TaskPriority, TaskStatus } from '../../types/api'
import { DATE_FMT } from '../../utils/format'
import { PRIORITY_OPTIONS, PriorityTag, STATUS_OPTIONS, shortTime, toTime } from './taskUi'

interface FormValues {
  title: string
  description?: string
  taskDate: Dayjs
  dueTime?: Dayjs
  priority: TaskPriority
}

/**
 * Задачи одного дня. Встраивается во вкладку окна дня в календаре.
 * Права (что можно менять) приходят с сервера в полях canEdit / canDelete / canChangeStatus.
 */
export function DayTasksPanel({ date }: { date: string }) {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<Task | 'new' | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['tasks', 'day', date],
    queryFn: () => tasksApi.day(date),
  })

  // любое изменение обновляет и список дня, и счётчики в ячейках календаря (ключи начинаются с 'tasks')
  const reload = () => queryClient.invalidateQueries({ queryKey: ['tasks'] })
  const fail = (e: unknown) => message.error(errorMessage(e))

  const setStatus = useMutation({
    mutationFn: (v: { id: number; status: TaskStatus }) => tasksApi.setStatus(v.id, v.status),
    onSuccess: reload,
    onError: fail,
  })
  const remove = useMutation({
    mutationFn: (id: number) => tasksApi.remove(id),
    onSuccess: () => { message.success('Задача удалена'); reload() },
    onError: fail,
  })
  const save = useMutation({
    mutationFn: (v: FormValues) => {
      const body: TaskForm = {
        title: v.title,
        description: v.description,
        taskDate: v.taskDate.format(DATE_FMT),
        dueTime: v.dueTime ? v.dueTime.format('HH:mm') : undefined,
        priority: v.priority,
      }
      return editing === 'new' ? tasksApi.create(body) : tasksApi.update((editing as Task).id, body)
    },
    onSuccess: () => { message.success('Задача сохранена'); setEditing(null); reload() },
    onError: fail,
  })

  const initial: Partial<FormValues> | undefined =
    editing === 'new'
      ? { taskDate: dayjs(date), priority: 'NORMAL' }
      : editing
        ? {
            title: editing.title, description: editing.description ?? undefined, taskDate: dayjs(editing.taskDate),
            dueTime: toTime(editing.dueTime), priority: editing.priority,
          }
        : undefined

  const p = data?.progress

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {error && (
        <Alert type="error" showIcon message={errorMessage(error)}
          action={<Button size="small" onClick={() => refetch()}>Повторить</Button>} />
      )}

      <div>
        <Typography.Text strong>
          {p && p.total > 0 ? `Выполнено ${p.done} из ${p.total}` : 'На этот день задач нет'}
        </Typography.Text>
        <Progress percent={p?.percent ?? 0} aria-label="Прогресс выполнения задач" />
      </div>

      <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>Добавить задачу</Button>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 24 }}><Spin /></div>
      ) : (data?.tasks.length ?? 0) === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Задач на этот день пока нет" />
      ) : (
        <List<Task> size="small" dataSource={data?.tasks ?? []} renderItem={(t) => (
          <List.Item key={t.id} actions={[
            t.canEdit && <Button key="e" size="small" onClick={() => setEditing(t)}>Изменить</Button>,
            t.canDelete && (
              <Popconfirm key="d" title="Удалить задачу?" okText="Удалить" cancelText="Назад"
                okButtonProps={{ danger: true }} onConfirm={() => remove.mutate(t.id)}>
                <Button size="small" danger>Удалить</Button>
              </Popconfirm>),
          ].filter(Boolean)}>
            <Space align="start" size="middle" style={{ width: '100%' }}>
              <Checkbox checked={t.status === 'DONE'} disabled={!t.canChangeStatus}
                aria-label={`Выполнено: ${t.title}`}
                onChange={(e) => setStatus.mutate({ id: t.id, status: e.target.checked ? 'DONE' : 'TODO' })} />
              <div>
                <Space wrap>
                  <Typography.Text delete={t.status === 'DONE'} strong>{t.title}</Typography.Text>
                  <PriorityTag priority={t.priority} />
                  {t.dueTime && <Typography.Text type="secondary">до {shortTime(t.dueTime)}</Typography.Text>}
                </Space>
                {t.description && <div><Typography.Text type="secondary">{t.description}</Typography.Text></div>}
                {t.createdById !== t.assigneeId && (
                  <div><Typography.Text type="secondary">Назначил: {t.createdByName}</Typography.Text></div>
                )}
                <Select size="small" value={t.status} options={STATUS_OPTIONS} disabled={!t.canChangeStatus}
                  style={{ width: 150, marginTop: 6 }} aria-label={`Статус: ${t.title}`}
                  onChange={(status) => setStatus.mutate({ id: t.id, status })} />
              </div>
            </Space>
          </List.Item>
        )} />
      )}

      {/* форма — вложенное окно поверх окна дня; key пересоздаёт форму с нужными начальными значениями */}
      <Modal open={editing !== null} destroyOnClose onCancel={() => setEditing(null)}
        title={editing === 'new' ? 'Новая задача' : 'Редактирование задачи'}
        okText="Сохранить" cancelText="Отмена" confirmLoading={save.isPending}
        okButtonProps={{ form: 'day-task-form', htmlType: 'submit' }}>
        {editing && (
          <Form<FormValues> id="day-task-form" key={editing === 'new' ? 'new' : editing.id} layout="vertical"
            requiredMark={false} initialValues={initial} onFinish={(v) => save.mutate(v)}>
            <Form.Item name="title" label="Название"
              rules={[{ required: true, whitespace: true, message: 'Укажите название задачи' },
                { max: 200, message: 'Не длиннее 200 символов' }]}>
              <Input autoFocus />
            </Form.Item>
            <Form.Item name="description" label="Описание" rules={[{ max: 2000, message: 'Не длиннее 2000 символов' }]}>
              <Input.TextArea rows={3} />
            </Form.Item>
            <Space wrap>
              <Form.Item name="taskDate" label="Дата" rules={[{ required: true, message: 'Укажите дату' }]}>
                <DatePicker format="DD.MM.YYYY" allowClear={false} />
              </Form.Item>
              <Form.Item name="dueTime" label="Время (необязательно)">
                <TimePicker format="HH:mm" minuteStep={5} />
              </Form.Item>
              <Form.Item name="priority" label="Приоритет">
                <Select options={PRIORITY_OPTIONS} style={{ width: 140 }} />
              </Form.Item>
            </Space>
          </Form>
        )}
      </Modal>
    </Space>
  )
}
