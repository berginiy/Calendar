import { useState } from 'react'
import { Avatar, Button, Drawer, Dropdown, Grid, Layout, Menu, Space, Tag, Typography } from 'antd'
import {
  CalendarOutlined, DashboardOutlined, LogoutOutlined, SettingOutlined, TeamOutlined, UserOutlined, LineChartOutlined,
  KeyOutlined, LaptopOutlined, ScheduleOutlined, MenuOutlined, QuestionCircleOutlined,
} from '@ant-design/icons'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { NotificationBell } from './NotificationBell'
import { BrandMark } from '../components/DeskMeter'
import { OnboardingTour } from '../features/help/OnboardingTour'
import { EMPLOYEE_LESSONS, MANAGER_LESSONS } from '../features/help/lessons'

const { Header, Content, Sider } = Layout

function Brand() {
  return (
    <div className="brand">
      <BrandMark />
      <span>OfficeFlow</span>
    </div>
  )
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isManager = user?.role === 'MANAGER'
  const screens = Grid.useBreakpoint()
  const desktop = screens.lg !== false // до первого измерения считаем экран широким, чтобы меню не мигало
  const [drawer, setDrawer] = useState(false)

  // Руководитель: «Команда» и «Сотрудники» собраны в один раздел, «Моя статистика», «Отчёты» и «Аналитика» — в другой
  const items = isManager
    ? [
        { key: '/calendar', icon: <CalendarOutlined />, label: 'Календарь' },
        {
          type: 'group' as const, key: 'manager', label: 'Руководитель',
          children: [
            { key: '/manager/dashboard', icon: <DashboardOutlined />, label: 'Дашборд' },
            { key: '/manager/control', icon: <ScheduleOutlined />, label: 'Контроль задач' },
            { key: '/manager/remote-work', icon: <LaptopOutlined />, label: 'Удалёнка' },
            { key: '/manager/team', icon: <TeamOutlined />, label: 'Команда' },
            { key: '/manager/stats', icon: <LineChartOutlined />, label: 'Статистика' },
            { key: '/manager/settings', icon: <SettingOutlined />, label: 'Настройки' },
            { key: '/manager/help', icon: <QuestionCircleOutlined />, label: 'Обучение' },
          ],
        },
      ]
    : [
        { key: '/calendar', icon: <CalendarOutlined />, label: 'Календарь' },
        { key: '/team', icon: <TeamOutlined />, label: 'Команда' },
        { key: '/my-statistics', icon: <LineChartOutlined />, label: 'Моя статистика' },
        { key: '/help', icon: <QuestionCircleOutlined />, label: 'Обучение' },
      ]

  const profileMenu = {
    items: [
      { key: 'password', icon: <KeyOutlined />, label: 'Сменить пароль' },
      { key: 'logout', icon: <LogoutOutlined />, label: 'Выйти' },
    ],
    onClick: ({ key }: { key: string }) => {
      if (key === 'password') navigate('/change-password')
      if (key === 'logout') { logout(); navigate('/login') }
    },
  }

  const menu = (
    <Menu mode="inline" theme="dark" selectedKeys={[pathname]} items={items}
      onClick={(e) => { navigate(e.key); setDrawer(false) }} style={{ borderInlineEnd: 0, background: 'transparent' }} />
  )

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {desktop && (
        <Sider className="app-sider" width={236} theme="dark">
          <div className="sider-inner">
            <Brand />
            {menu}
          </div>
        </Sider>
      )}
      {!desktop && (
        <Drawer open={drawer} onClose={() => setDrawer(false)} placement="left" width={264} closable={false}
          styles={{ body: { padding: 0, background: '#17212B' }, header: { display: 'none' } }}>
          <Brand />
          {menu}
        </Drawer>
      )}
      <Layout>
        <Header className="app-header">
          {!desktop && (
            <Button type="text" icon={<MenuOutlined />} aria-label="Открыть меню" onClick={() => setDrawer(true)} />
          )}
          <span style={{ flex: 1 }} />
          <NotificationBell />
          <Dropdown menu={profileMenu} trigger={['click']}>
            <Space style={{ cursor: 'pointer' }} role="button" tabIndex={0} aria-label="Меню профиля">
              <Avatar style={{ background: '#1F6F5C' }} icon={<UserOutlined />} />
              <Typography.Text className="user-name">{user?.firstName} {user?.lastName}</Typography.Text>
              {isManager && <Tag color="gold" style={{ marginInlineEnd: 0 }}>Руководитель</Tag>}
            </Space>
          </Dropdown>
        </Header>
        <Content className="app-content">
          <Outlet />
        </Content>
        {user && (isManager
          ? <OnboardingTour userId={user.id} lessons={MANAGER_LESSONS} helpRoute="/manager/help"
              welcome="Это короткая экскурсия по всем разделам руководителя. Её можно закрыть в любой момент и запустить снова на странице «Обучение»." />
          : <OnboardingTour userId={user.id} lessons={EMPLOYEE_LESSONS} helpRoute="/help"
              welcome="Это короткая экскурсия: как отметиться в офисе или удалённо, заполнить отчёт и вести задачи. Её можно закрыть в любой момент и запустить снова на странице «Обучение»." />)}
      </Layout>
    </Layout>
  )
}
