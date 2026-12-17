import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { LoginPage } from './features/auth/LoginPage'
import { ChangePasswordPage } from './features/auth/ChangePasswordPage'
import { ProtectedRoute } from './features/auth/ProtectedRoute'
import { CalendarPage } from './features/calendar/CalendarPage'
import { TeamPage } from './features/team/TeamPage'
import { MyStatisticsPage } from './features/statistics/MyStatisticsPage'
import { DashboardPage } from './features/manager-dashboard/DashboardPage'
import { AnalyticsPage } from './features/analytics/AnalyticsPage'
import { EmployeesPage } from './features/employees/EmployeesPage'
import { ReportsPage } from './features/reports/ReportsPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { ManagerRemoteWorkPage } from './features/remote-work/ManagerRemoteWorkPage'
import { StatsHubPage, TeamHubPage } from './features/hub/HubPages'
import { ManagerControlPage } from './features/manager-control/ManagerControlPage'
import { EmployeeHelpPage, HelpPage } from './features/help/HelpPage'

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route element={<AppLayout />}>
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/my-statistics" element={<MyStatisticsPage />} />
          {/* задачи теперь открываются из календаря; старые ссылки ведут туда же */}
          <Route path="/tasks" element={<Navigate to="/calendar" replace />} />
          <Route path="/help" element={<EmployeeHelpPage />} />
          <Route path="/preferences" element={<Navigate to="/calendar" replace />} />
          <Route element={<ProtectedRoute roles={['MANAGER']} />}>
            <Route path="/manager/dashboard" element={<DashboardPage />} />
            <Route path="/manager/analytics" element={<AnalyticsPage />} />
            <Route path="/manager/remote-work" element={<ManagerRemoteWorkPage />} />
            <Route path="/manager/tasks" element={<Navigate to="/manager/control" replace />} />
            <Route path="/manager/help" element={<HelpPage />} />
            <Route path="/manager/control" element={<ManagerControlPage />} />
            <Route path="/manager/team" element={<TeamHubPage />} />
            <Route path="/manager/stats" element={<StatsHubPage />} />
            <Route path="/manager/allocation" element={<Navigate to="/manager/control" replace />} />
            <Route path="/manager/reports" element={<ReportsPage />} />
            <Route path="/manager/employees" element={<EmployeesPage />} />
            <Route path="/manager/settings" element={<SettingsPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/calendar" replace />} />
    </Routes>
  )
}
