import { useState } from 'react'
import {
  Alert, App, Button, Card, Col, Collapse, DatePicker, Empty, Form, InputNumber, Modal, Row, Space, Spin, Statistic,
  Table, Tabs, Tag, Typography,
} from 'antd'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import dayjs, { type Dayjs } from 'dayjs'
import { managerApi } from '../../api/endpoints'
import { errorMessage } from '../../api/client'
import type { ManagerRemoteRow, QuotaPeriod, UserQuotaRow } from '../../types/api'
import { DATE_FMT, formatDate, todayBishkek } from '../../utils/format'
import { SafeLinks } from './links'
import { describeQuota } from './quota'

const REPORT_TEXT_STYLE = { whiteSpace: 'pre-wrap', wordBreak: 'break-word' } as const

function ReportBody({ text, links }: { text: string; links: string[] }) {
  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ ...REPORT_TEXT_STYLE, marginBottom: 0 }}>{text}</Typography.Paragraph>
      {links.length > 0 && (
        <div>
          <Typography.Text type="secondary">Ссылки:</Typography.Text>
          <SafeLinks links={links} />
        </div>
      )}
    </Space>
  )
}

// ------------------------------------------------------------------ на дату

function OnDateTab() {
  const [date, setDate] = useState<Dayjs>(() => dayjs(todayBishkek()))
  const d = date.format(DATE_FMT)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['manager-remote', 'day', d],
    queryFn: () => managerApi.remoteOnDate(d),
  })

  // строка раскрывается нажатием, поэтому работает и на телефоне (без hover)
  const items = (data?.rows ?? []).map((row: ManagerRemoteRow) => ({
    key: String(row.userId),
    label: (
      <Space wrap>
        <b>{row.userName}</b>
        <Tag color={row.reportStatus === 'SUBMITTED' ? 'green' : 'default'}>
          {row.reportStatus === 'SUBMITTED' ? 'Отчёт заполнен' : 'Отчёта нет'}
        </Tag>
      </Space>
    ),
    children: row.report
      ? <ReportBody text={row.report.text} links={row.report.links} />
      : <Typography.Text type="secondary">Сотрудник ещё не заполнил отчёт на эту дату</Typography.Text>,
  }))

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <DatePicker value={date} allowClear={false} onChange={(v) => v && setDate(v)} format="DD.MM.YYYY" />
      {error && (
        <Alert type="error" showIcon message={errorMessage(error)}
          action={<Button size="small" onClick={() => refetch()}>Повторить</Button>} />
      )}
      <Row gutter={[16, 16]}>
        <Col xs={12}><Card size="small" loading={isLoading}><Statistic title="Работают удалённо" value={data?.total} /></Card></Col>
        <Col xs={12}><Card size="small" loading={isLoading}><Statistic title="Отчётов заполнено" value={data?.submitted} /></Card></Col>
      </Row>
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 24 }}><Spin /></div>
      ) : items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="На эту дату никто не работает удалённо" />
      ) : (
        <Collapse accordion items={items} />
      )}
    </Space>
  )
}

// ------------------------------------------------------------------ отчёты за период

function PeriodTab() {
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [dayjs(todayBishkek()).subtract(6, 'day'), dayjs(todayBishkek())])
  const from = range[0].format(DATE_FMT)
  const to = range[1].format(DATE_FMT)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['manager-remote', 'reports', from, to],
    queryFn: () => managerApi.remoteReports(from, to),
  })
  const items = (data ?? []).map((r) => ({
    key: `${r.userId}-${r.date}`,
    label: <Space wrap><span>{formatDate(r.date)}</span><b>{r.userName}</b></Space>,
    children: <ReportBody text={r.text} links={r.links} />,
  }))
  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <DatePicker.RangePicker value={range} allowClear={false} format="DD.MM.YYYY"
        onChange={(v) => v && v[0] && v[1] && setRange([v[0], v[1]])} />
      {error && (
        <Alert type="error" showIcon message={errorMessage(error)}
          action={<Button size="small" onClick={() => refetch()}>Повторить</Button>} />
      )}
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 24 }}><Spin /></div>
      ) : items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Отчётов за выбранный период нет" />
      ) : (
        <Collapse accordion items={items} />
      )}
    </Space>
  )
}

// ------------------------------------------------------------------ квоты

interface QuotaForm {
  weekLimit: number | null
  monthLimit: number | null
}

function QuotaCell({ p }: { p: QuotaPeriod }) {
  return (
    <Space direction="vertical" size={0}>
      <span>{describeQuota(p)}</span>
      {p.source === 'INDIVIDUAL' && <Tag color="gold">индивидуально</Tag>}
    </Space>
  )
}

function QuotasTab() {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<UserQuotaRow | null>(null)
  const [form] = Form.useForm<QuotaForm>()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['manager-remote', 'quotas'],
    queryFn: () => managerApi.remoteQuotas(),
  })

  const save = useMutation({
    mutationFn: (v: QuotaForm) =>
      managerApi.saveRemoteQuota(editing!.userId, { weekLimit: v.weekLimit ?? null, monthLimit: v.monthLimit ?? null }),
    onSuccess: () => {
      message.success('Квота сохранена')
      setEditing(null)
      queryClient.invalidateQueries({ queryKey: ['manager-remote'] })
      queryClient.invalidateQueries({ queryKey: ['calendar'] })
      queryClient.invalidateQueries({ queryKey: ['remote-quota'] })
    },
    onError: (e) => message.error(errorMessage(e)),
  })

  const open = (row: UserQuotaRow) => {
    setEditing(row)
    form.setFieldsValue({ weekLimit: row.individualWeekLimit, monthLimit: row.individualMonthLimit })
  }

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Alert type="info" showIcon
        message="Индивидуальная квота важнее общего правила (Настройки → лимиты). Пустое поле — действует общее правило. 0 — удалёнка запрещена."
        description="Уже оформленные удалённые дни не отменяются: новая квота действует на следующие заявки." />
      {error && (
        <Alert type="error" showIcon message={errorMessage(error)}
          action={<Button size="small" onClick={() => refetch()}>Повторить</Button>} />
      )}
      <Table<UserQuotaRow> rowKey="userId" loading={isLoading} dataSource={data ?? []} scroll={{ x: true }}
        pagination={{ pageSize: 20, hideOnSinglePage: true }} locale={{ emptyText: 'Сотрудники не найдены' }}
        columns={[
          { title: 'Сотрудник', dataIndex: 'userName' },
          { title: 'Неделя', render: (_: unknown, r) => <QuotaCell p={r.week} /> },
          { title: 'Месяц', render: (_: unknown, r) => <QuotaCell p={r.month} /> },
          {
            title: '', key: 'edit',
            render: (_: unknown, r) => (
              <Button size="small" onClick={() => open(r)} aria-label={`Изменить квоту: ${r.userName}`}>Изменить</Button>
            ),
          },
        ]} />
      <Modal open={!!editing} title={editing ? `Квота: ${editing.userName}` : ''} okText="Сохранить" cancelText="Отмена"
        confirmLoading={save.isPending} onCancel={() => setEditing(null)} onOk={() => form.submit()} destroyOnClose forceRender>
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)}>
          <Form.Item name="weekLimit" label="Удалённых дней в неделю (пусто — общее правило)">
            <InputNumber min={0} max={7} precision={0} style={{ width: '100%' }} placeholder="Общее правило" />
          </Form.Item>
          <Form.Item name="monthLimit" label="Удалённых дней в месяц (пусто — общее правило)">
            <InputNumber min={0} max={31} precision={0} style={{ width: '100%' }} placeholder="Общее правило" />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  )
}

export function ManagerRemoteWorkPage() {
  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={3} style={{ margin: 0 }}>Удалённая работа</Typography.Title>
      <Tabs destroyOnHidden items={[
        { key: 'day', label: 'На дату', children: <OnDateTab /> },
        { key: 'period', label: 'Отчёты за период', children: <PeriodTab /> },
        { key: 'quotas', label: 'Квоты', children: <QuotasTab /> },
      ]} />
    </Space>
  )
}
