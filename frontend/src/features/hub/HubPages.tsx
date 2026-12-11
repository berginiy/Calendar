import type { ReactNode } from 'react'
import { Space, Tabs, Typography } from 'antd'
import { useSearchParams } from 'react-router-dom'
import { TeamPage } from '../team/TeamPage'
import { EmployeesPage } from '../employees/EmployeesPage'
import { MyStatisticsPage } from '../statistics/MyStatisticsPage'
import { ReportsPage } from '../reports/ReportsPage'
import { AnalyticsPage } from '../analytics/AnalyticsPage'

interface HubTab { key: string; label: string; node: ReactNode }

/** Несколько страниц в одной: вкладка запоминается в адресе (?tab=...), поэтому работает «Назад» и ссылки. */
function Hub({ title, tabs }: { title: string; tabs: HubTab[] }) {
  const [params, setParams] = useSearchParams()
  const requested = params.get('tab')
  const active = tabs.some((t) => t.key === requested) ? (requested as string) : tabs[0].key
  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Title level={3} style={{ margin: 0 }}>{title}</Typography.Title>
      <Tabs activeKey={active} destroyOnHidden onChange={(k) => setParams({ tab: k }, { replace: true })}
        items={tabs.map((t) => ({ key: t.key, label: t.label, children: t.node }))} />
    </Space>
  )
}

/** Руководитель: «Команда» и «Сотрудники» в одном разделе. */
export function TeamHubPage() {
  return (
    <Hub title="Команда" tabs={[
      { key: 'team', label: 'Календарь команды', node: <TeamPage /> },
      { key: 'employees', label: 'Сотрудники', node: <EmployeesPage /> },
    ]} />
  )
}

/** Руководитель: «Моя статистика», «Отчёты» и «Аналитика» в одном разделе. */
export function StatsHubPage() {
  return (
    <Hub title="Статистика" tabs={[
      { key: 'my', label: 'Моя статистика', node: <MyStatisticsPage /> },
      { key: 'reports', label: 'Отчёты', node: <ReportsPage /> },
      { key: 'analytics', label: 'Аналитика', node: <AnalyticsPage /> },
    ]} />
  )
}
