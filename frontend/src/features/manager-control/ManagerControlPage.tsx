import { useState } from 'react'
import { Alert, Button, Modal, Space, Spin, Typography } from 'antd'
import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { calendarApi } from '../../api/endpoints'
import { errorMessage } from '../../api/client'
import { DATE_FMT, formatDate, todayBishkek } from '../../utils/format'
import { ManagerDayPanel } from '../calendar/ManagerDayPanel'
import { ManagerMonthBoard } from '../calendar/ManagerMonthBoard'

/**
 * Контроль работы команды: по месяцу видно, кто в офисе и кто удалённо, как идут задачи и сданы ли отчёты.
 * День открывает список сотрудников и их задачи. Личный календарь руководителя — отдельная страница «Календарь».
 */
export function ManagerControlPage() {
  const [month, setMonth] = useState(() => dayjs(todayBishkek()).startOf('month'))
  const [date, setDate] = useState<string | null>(null)
  const from = month.format(DATE_FMT)
  const to = month.endOf('month').format(DATE_FMT)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['calendar', from, to],
    queryFn: () => calendarApi.get(from, to),
  })

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
        <Typography.Title level={3} style={{ margin: 0, textTransform: 'capitalize' }}>
          Контроль: {month.format('MMMM YYYY')}
        </Typography.Title>
        <Space>
          <Button icon={<LeftOutlined />} onClick={() => setMonth(month.subtract(1, 'month'))} aria-label="Предыдущий месяц" />
          <Button onClick={() => setMonth(dayjs(todayBishkek()).startOf('month'))}>Сегодня</Button>
          <Button icon={<RightOutlined />} onClick={() => setMonth(month.add(1, 'month'))} aria-label="Следующий месяц" />
        </Space>
      </Space>

      {error ? (
        <Alert type="error" showIcon message={errorMessage(error)}
          action={<Button size="small" onClick={() => refetch()}>Повторить</Button>} />
      ) : isLoading ? (
        <div style={{ textAlign: 'center', padding: 48 }}><Spin size="large" /></div>
      ) : (
        <ManagerMonthBoard month={month} days={data ?? []} onSelect={(d) => setDate(d.date)} />
      )}

      <Modal open={date !== null} onCancel={() => setDate(null)} footer={null} width={720} destroyOnClose
        title={date ? `Сотрудники и задачи: ${formatDate(date)}` : ''}>
        {date && <ManagerDayPanel date={date} />}
      </Modal>
    </Space>
  )
}
