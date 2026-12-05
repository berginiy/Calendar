import { Alert, Card, Space, Typography } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { remoteWorkApi } from '../../api/endpoints'
import { describeQuota } from './quota'

/** Сколько удалённых дней доступно, использовано и осталось в текущих неделе и месяце. */
export function RemoteQuotaCard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['remote-quota'],
    queryFn: () => remoteWorkApi.quota(),
  })
  if (error) return <Alert type="warning" showIcon message="Не удалось загрузить квоту удалённой работы" />
  return (
    <Card size="small" title="Моя квота удалённой работы" loading={isLoading}>
      {data && (
        <Space direction="vertical" size={2}>
          <Typography.Text>На этой неделе: <b>{describeQuota(data.week)}</b></Typography.Text>
          <Typography.Text>В этом месяце: <b>{describeQuota(data.month)}</b></Typography.Text>
        </Space>
      )}
    </Card>
  )
}
