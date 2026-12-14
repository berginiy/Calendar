import { AxiosError, type AxiosResponse } from 'axios'
import { api, errorMessage, retryPolicy } from './client'

function apiError(status: number, data?: unknown): AxiosError {
  const err = new AxiosError('fail')
  err.response = { status, data } as AxiosResponse
  return err
}

describe('errorMessage', () => {
  it('возвращает сообщение backend', () => {
    expect(errorMessage(apiError(409, { code: 'NO_FREE_SEATS', message: 'Свободных мест нет' }))).toBe('Свободных мест нет')
  })

  it('понятный текст при отсутствии связи', () => {
    expect(errorMessage(new AxiosError('Network Error'))).toContain('Нет связи с сервером')
  })

  it('не раскрывает технические детали при 500', () => {
    expect(errorMessage(apiError(500, '<html>stack trace</html>'))).toBe('Внутренняя ошибка сервера. Повторите попытку позже')
  })

  it('сообщение по умолчанию для неизвестной ошибки', () => {
    expect(errorMessage(new Error('boom'))).toBe('Не удалось выполнить действие')
  })
})

describe('автоповтор запросов, пока сервер просыпается', () => {
  const original = retryPolicy.delaysMs
  beforeEach(() => { retryPolicy.delaysMs = [0, 0, 0] })
  afterEach(() => { retryPolicy.delaysMs = original })

  function adapterReturning(results: Array<number | 'network'>) {
    const calls: string[] = []
    const adapter = async (config: { method?: string; url?: string }) => {
      calls.push(`${config.method} ${config.url}`)
      const next = results[Math.min(calls.length - 1, results.length - 1)]
      if (next === 'network') throw Object.assign(new AxiosError('Network Error'), { config })
      const response = { status: next, data: { ok: true }, config, headers: {}, statusText: '' } as AxiosResponse
      if (next >= 400) throw Object.assign(new AxiosError('fail'), { response, config })
      return response
    }
    return { adapter, calls }
  }

  it('GET повторяется после сетевой ошибки и в итоге проходит', async () => {
    const { adapter, calls } = adapterReturning(['network', 503, 200])
    const res = await api.get('/calendar', { adapter: adapter as never })
    expect(res.data).toEqual({ ok: true })
    expect(calls).toHaveLength(3)
  })

  it('перестаёт повторять после лимита попыток и отдаёт ошибку', async () => {
    const { adapter, calls } = adapterReturning(['network'])
    await expect(api.get('/calendar', { adapter: adapter as never })).rejects.toBeInstanceOf(AxiosError)
    expect(calls).toHaveLength(4) // первый запрос и три повтора
  })

  it('POST не повторяется, чтобы действие не выполнилось дважды', async () => {
    const { adapter, calls } = adapterReturning(['network', 200])
    await expect(api.post('/remote-days', {}, { adapter: adapter as never })).rejects.toBeInstanceOf(AxiosError)
    expect(calls).toHaveLength(1)
  })

  it('обычные ответы сервера (например, 409) не повторяются', async () => {
    const { adapter, calls } = adapterReturning([409])
    await expect(api.get('/calendar', { adapter: adapter as never })).rejects.toBeInstanceOf(AxiosError)
    expect(calls).toHaveLength(1)
  })
})
