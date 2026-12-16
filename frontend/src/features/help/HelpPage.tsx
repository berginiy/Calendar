import { Alert, Button, Card, Col, Row, Space, Typography } from 'antd'
import { PlayCircleOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { LESSONS } from './lessons'
import { startTour } from './tour'

export function HelpPage() {
  const navigate = useNavigate()
  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
        <Typography.Title level={3} style={{ margin: 0 }}>Обучение</Typography.Title>
        <Button type="primary" icon={<PlayCircleOutlined />} onClick={startTour}>Запустить экскурсию</Button>
      </Space>
      <Alert type="info" showIcon
        message="Здесь собраны уроки по всем разделам руководителя"
        description="Экскурсия по очереди подсвечивает пункты меню и показывает, что в них есть. Ниже те же разделы с пошаговыми подсказками: нажмите «Открыть раздел», чтобы перейти и попробовать." />
      <Row gutter={[16, 16]}>
        {LESSONS.map((l, i) => (
          <Col key={l.id} xs={24} md={12} xl={8}>
            <Card hoverable={false} title={`${i + 1}. ${l.title}`} style={{ height: '100%' }}
              cover={<div className="help-cover"><l.Illustration /></div>}
              actions={l.route ? [
                <Button key="open" type="link" onClick={() => navigate(l.route as string)}>Открыть раздел</Button>,
              ] : undefined}>
              <Typography.Paragraph>{l.summary}</Typography.Paragraph>
              <ol style={{ margin: 0, paddingInlineStart: 20 }}>
                {l.steps.map((s) => <li key={s} style={{ marginBottom: 4 }}>{s}</li>)}
              </ol>
            </Card>
          </Col>
        ))}
      </Row>
    </Space>
  )
}
