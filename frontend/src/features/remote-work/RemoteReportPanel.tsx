import { useEffect, useState } from 'react'
import { Alert, App, Button, Form, Input, Select, Space, Spin, Tag, Typography } from 'antd'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { remoteWorkApi } from '../../api/endpoints'
import { errorMessage } from '../../api/client'
import { formatDateTime } from '../../utils/format'
import { isHttpUrl } from './url'

interface FormValues {
  text: string
  links: string[]
}

/** Отчёт сотрудника по удалённому дню: текст планируемых задач и ссылки (например, на Jira). */
export function RemoteReportPanel({ date }: { date: string }) {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const [form] = Form.useForm<FormValues>()
  const [dirty, setDirty] = useState(false)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['remote-report', date],
    queryFn: () => remoteWorkApi.report(date),
  })

  // форма заполняется данными сервера, но не затирает то, что человек уже начал вводить
  useEffect(() => {
    if (data && !dirty) form.setFieldsValue({ text: data.text, links: data.links })
  }, [data, dirty, form])

  const save = useMutation({
    mutationFn: (v: FormValues) => {
      const body = { text: v.text.trim(), links: (v.links ?? []).map((l) => l.trim()).filter(Boolean) }
      return data?.id != null
        ? remoteWorkApi.updateReport(data.id, body)
        : remoteWorkApi.createReport({ date, ...body })
    },
    onSuccess: (saved) => {
      message.success('Отчёт сохранён')
      setDirty(false)
      queryClient.setQueryData(['remote-report', date], saved)
      queryClient.invalidateQueries({ queryKey: ['manager-remote'] })
    },
    onError: (e) => message.error(errorMessage(e)),
  })

  if (isLoading) return <div style={{ textAlign: 'center', padding: 24 }}><Spin /></div>
  if (error) {
    return (
      <Alert type="error" showIcon message={errorMessage(error)}
        action={<Button size="small" onClick={() => refetch()}>Повторить</Button>} />
    )
  }
  const submitted = data?.status === 'SUBMITTED'
  const editable = data?.remoteDayActive ?? false

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Tag color={submitted ? 'green' : 'default'}>{submitted ? 'Отчёт заполнен' : 'Отчёт не заполнен'}</Tag>
        {submitted && <Typography.Text type="secondary">Обновлён: {formatDateTime(data?.updatedAt)}</Typography.Text>}
      </Space>
      {!editable && (
        <Alert type="info" showIcon message="Отчёт можно заполнить только на день, отмеченный как удалённая работа" />
      )}
      <Form form={form} layout="vertical" disabled={!editable || save.isPending}
        onValuesChange={() => setDirty(true)} onFinish={(v) => save.mutate(v)}>
        <Form.Item name="text" label="Над чем планируете работать"
          rules={[
            { required: true, whitespace: true, message: 'Опишите планируемые задачи' },
            { max: 4000, message: 'Не длиннее 4000 символов' },
          ]}>
          <Input.TextArea rows={5} maxLength={4000} showCount placeholder="Задачи и работы на этот день" />
        </Form.Item>
        <Form.Item name="links" label="Ссылки на задачи или материалы"
          extra="Введите адрес и нажмите Enter. Допустимы только http:// и https://"
          rules={[{
            validator: (_r, value: string[] | undefined) => {
              const list = value ?? []
              if (list.length > 10) return Promise.reject(new Error('Не более 10 ссылок'))
              const bad = list.find((l) => !isHttpUrl(l.trim()))
              return bad ? Promise.reject(new Error(`Некорректная ссылка: ${bad}`)) : Promise.resolve()
            },
          }]}>
          <Select mode="tags" open={false} tokenSeparators={[' ', '\n']} placeholder="https://jira.example.com/browse/ABC-1" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={save.isPending} disabled={!editable}>
          {submitted ? 'Сохранить изменения' : 'Сохранить отчёт'}
        </Button>
      </Form>
    </Space>
  )
}
