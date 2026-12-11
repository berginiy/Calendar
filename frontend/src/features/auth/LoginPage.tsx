import { useState } from 'react'
import { Alert, Button, Form, Input, Typography } from 'antd'
import { LockOutlined, MailOutlined } from '@ant-design/icons'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { errorMessage } from '../../api/client'
import { BrandMark, DeskMeter } from '../../components/DeskMeter'

interface LoginForm {
  email: string
  password: string
}

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const target = (location.state as { from?: string } | null)?.from ?? '/calendar'

  if (user) return <Navigate to={target} replace />

  const onFinish = async (values: LoginForm) => {
    setSubmitting(true)
    setError(null)
    try {
      await login(values.email.trim(), values.password)
      navigate(target, { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login">
      <aside className="login-side">
        <div className="brand"><BrandMark size={28} /><span>OfficeFlow</span></div>
        <div>
          <Typography.Title level={2} className="login-headline">
            Мест меньше, чем людей. Отметьте заранее, где вы работаете.
          </Typography.Title>
          <DeskMeter occupied={6} capacity={10} size="lg" />
          <p className="login-note">Каждый квадрат — одно рабочее место. Закрашенные уже заняты.</p>
        </div>
      </aside>
      <main className="login-main">
        <div className="login-form">
          <Typography.Title level={3} style={{ marginTop: 0 }}>Вход</Typography.Title>
          <Typography.Paragraph type="secondary">
            Войдите, чтобы выбрать офис или удалённую работу.
          </Typography.Paragraph>
          {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}
          <Form<LoginForm> layout="vertical" onFinish={onFinish} requiredMark={false} size="large">
            <Form.Item
              name="email"
              label="Email"
              rules={[{ required: true, message: 'Введите email' }, { type: 'email', message: 'Некорректный email' }]}
            >
              <Input prefix={<MailOutlined />} autoComplete="username" />
            </Form.Item>
            <Form.Item name="password" label="Пароль" rules={[{ required: true, message: 'Введите пароль' }]}>
              <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={submitting}>
              Войти
            </Button>
          </Form>
        </div>
      </main>
    </div>
  )
}
