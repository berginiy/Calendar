import { Segmented, Tag } from 'antd'
import { DeskMeter } from '../../components/DeskMeter'

/**
 * Мини-макеты интерфейса для обучения. Это не скриншоты, а нарисованные кодом упрощённые копии экранов,
 * поэтому они всегда в цветах сайта и не устаревают. Они не кликабельны.
 */
function Frame({ children }: { children: React.ReactNode }) {
  return <div className="help-illus" aria-hidden="true">{children}</div>
}

const box = { background: '#fff', border: '1px solid #E3E8E6', borderRadius: 10, padding: 10 } as const

export function IllToday() {
  return (
    <Frame>
      <div style={{ ...box, borderLeft: '5px solid #1F6F5C' }}>
        <div style={{ fontSize: 11, color: '#8A94A0' }}>Среда, 9 декабря</div>
        <div style={{ fontWeight: 650, fontSize: 15, margin: '2px 0 8px' }}>Где вы работаете сегодня?</div>
        <DeskMeter occupied={4} capacity={10} />
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <span style={{ background: '#1F6F5C', color: '#fff', borderRadius: 8, padding: '5px 14px', fontSize: 12, fontWeight: 600 }}>В офис</span>
          <span style={{ border: '1px solid #1F7AE0', color: '#1F7AE0', borderRadius: 8, padding: '5px 14px', fontSize: 12, fontWeight: 600 }}>Удалённо</span>
        </div>
      </div>
    </Frame>
  )
}

export function IllDashboard() {
  const stat = (label: string, value: number, color: string) => (
    <div style={{ ...box, flex: 1, textAlign: 'center' }}>
      <div style={{ fontSize: 11, color: '#8A94A0' }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 650, color }}>{value}</div>
    </div>
  )
  return (
    <Frame>
      <div style={{ display: 'flex', gap: 8 }}>
        {stat('В офисе', 5, '#5B3FD1')}{stat('Удалённо', 3, '#1F7AE0')}{stat('Не выбрали', 7, '#8A94A0')}
      </div>
      <div style={{ ...box, marginTop: 8 }}>
        <div style={{ fontSize: 11, color: '#8A94A0', marginBottom: 4 }}>Места: занято 5 из 10</div>
        <DeskMeter occupied={5} capacity={10} />
      </div>
    </Frame>
  )
}

export function IllControl() {
  return (
    <Frame>
      <div style={{ ...box, borderLeft: '5px solid #C93C3C', background: '#FDEEEE' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
          <b style={{ fontSize: 16 }}>11 <span style={{ fontWeight: 400, color: '#8A94A0', fontSize: 11 }}>Пт</span></b>
          <span>Места 10/10</span>
        </div>
        <div style={{ display: 'flex', height: 7, borderRadius: 4, overflow: 'hidden', margin: '6px 0', background: '#ECEFEE' }}>
          <span style={{ width: '67%', background: '#5B3FD1' }} /><span style={{ width: '13%', background: '#1F7AE0' }} />
        </div>
        <div style={{ fontSize: 11, color: '#B96A00', fontWeight: 600 }}>Отчёты 0/2 — не все</div>
      </div>
      <div style={{ ...box, marginTop: 8 }}>
        <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6 }}>Айбек Асанов</div>
        <Segmented size="small" value="Удалённо" options={['В офисе', 'Удалённо', 'Не отмечен']} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: 12 }}>
          <input type="checkbox" readOnly checked /> Подготовить релиз <Tag style={{ marginInlineStart: 'auto' }}>В работе</Tag>
        </div>
      </div>
    </Frame>
  )
}

export function IllRemote() {
  return (
    <Frame>
      <div style={box}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <b style={{ fontSize: 12 }}>Айбек Асанов</b><Tag color="green" style={{ margin: 0 }}>Отчёт заполнен</Tag>
        </div>
        <div style={{ fontSize: 11, color: '#4A5560', margin: '6px 0' }}>Разбор багов по релизу. jira.example.com/browse/B-7</div>
      </div>
      <div style={{ ...box, marginTop: 8, display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
        <span>Бермет Бекова</span><span>1 из 2, осталось 1 <Tag color="gold" style={{ margin: 0 }}>индивидуально</Tag></span>
      </div>
    </Frame>
  )
}

export function IllTeam() {
  return (
    <Frame>
      <div style={box}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>Асанов Айбек <Tag style={{ marginInlineStart: 4 }}>Сотрудник</Tag></div>
        <div style={{ fontSize: 11, color: '#8A94A0', margin: '2px 0 6px' }}>employee01@example.com <Tag color="green" style={{ marginInlineStart: 4 }}>Активен</Tag></div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {['Изменить', 'Сбросить пароль'].map((t) => (
            <span key={t} style={{ border: '1px solid #D9D9D9', borderRadius: 6, padding: '2px 8px', fontSize: 11 }}>{t}</span>
          ))}
          <span style={{ border: '1px solid #C93C3C', color: '#C93C3C', borderRadius: 6, padding: '2px 8px', fontSize: 11 }}>Отключить</span>
        </div>
      </div>
    </Frame>
  )
}

export function IllStats() {
  const bars = [30, 55, 80, 45, 95, 60, 35]
  return (
    <Frame>
      <div style={{ ...box, display: 'flex', alignItems: 'flex-end', gap: 6, height: 96 }}>
        {bars.map((h, i) => (
          <span key={i} style={{ flex: 1, height: `${h}%`, borderRadius: 3, background: h >= 90 ? '#C93C3C' : h >= 70 ? '#B96A00' : '#1F6F5C' }} />
        ))}
      </div>
      <div style={{ fontSize: 11, color: '#8A94A0', marginTop: 4 }}>Загрузка офиса по дням недели</div>
    </Frame>
  )
}

export function IllSettings() {
  const row = (a: string, b: string) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '5px 0', borderBottom: '1px solid #F0F2F1' }}>
      <span>{a}</span><b>{b}</b>
    </div>
  )
  return (
    <Frame>
      <div style={box}>
        {row('Мест в офисе', '10')}{row('Срок отмены', 'до начала дня')}{row('Лимит удалёнки в неделю', '1 день')}{row('Лимит удалёнки в месяц', '4 дня')}
      </div>
    </Frame>
  )
}

export function IllProfile() {
  return (
    <Frame>
      <div style={{ ...box, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
        <span style={{ fontSize: 16 }}>🔔</span>
        <span style={{ width: 26, height: 26, borderRadius: '50%', background: '#1F6F5C', display: 'inline-block' }} />
        <span style={{ fontSize: 12 }}>Manager Admin</span><Tag color="gold" style={{ margin: 0 }}>Руководитель</Tag>
      </div>
      <div style={{ ...box, marginTop: 6, fontSize: 12, width: 150, marginLeft: 'auto' }}>
        <div style={{ padding: '3px 0' }}>Сменить пароль</div><div style={{ padding: '3px 0' }}>Выйти</div>
      </div>
    </Frame>
  )
}

export function IllBookDay() {
  return (
    <Frame>
      <div style={box}>
        <div style={{ fontWeight: 650, fontSize: 13, marginBottom: 6 }}>14.12.2026, пн</div>
        <div style={{ display: 'flex', gap: 14, fontSize: 11, borderBottom: '1px solid #E3E8E6', paddingBottom: 6, marginBottom: 8 }}>
          <b style={{ color: '#1F6F5C', borderBottom: '2px solid #1F6F5C', paddingBottom: 4 }}>Присутствие</b>
          <span style={{ color: '#8A94A0' }}>Задачи</span>
        </div>
        <div style={{ fontSize: 11, color: '#4A5560', marginBottom: 6 }}>Офис: 1 / 10, свободно: 9 · Мой статус: не выбран</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <span style={{ background: '#1F6F5C', color: '#fff', borderRadius: 8, padding: '5px 10px', fontSize: 11, fontWeight: 600 }}>Забронировать место</span>
          <span style={{ border: '1px solid #1F7AE0', color: '#1F7AE0', borderRadius: 8, padding: '5px 10px', fontSize: 11, fontWeight: 600 }}>Работаю удалённо</span>
        </div>
      </div>
    </Frame>
  )
}

export function IllReportForm() {
  return (
    <Frame>
      <div style={box}>
        <Tag color="green" style={{ margin: '0 0 6px' }}>Удалённо</Tag>
        <div style={{ fontSize: 11, color: '#4A5560', marginBottom: 3 }}>Над чем планируете работать</div>
        <div style={{ border: '1px solid #D9D9D9', borderRadius: 8, padding: 6, fontSize: 11, minHeight: 38 }}>Подготовить релиз, ответить на заявки</div>
        <div style={{ fontSize: 11, color: '#4A5560', margin: '6px 0 3px' }}>Ссылки</div>
        <div style={{ border: '1px solid #D9D9D9', borderRadius: 8, padding: 4, fontSize: 11 }}>
          <Tag style={{ margin: 0 }}>https://jira.example.com/browse/B-7</Tag>
        </div>
        <span style={{ display: 'inline-block', marginTop: 8, background: '#1F6F5C', color: '#fff', borderRadius: 8, padding: '4px 12px', fontSize: 11, fontWeight: 600 }}>Сохранить отчёт</span>
      </div>
    </Frame>
  )
}

export function IllTasks() {
  const row = (title: string, status: string, checked: boolean) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 0', borderBottom: '1px solid #F0F2F1', fontSize: 12 }}>
      <input type="checkbox" readOnly checked={checked} /> <span style={{ flex: 1 }}>{title}</span>
      <Tag style={{ margin: 0 }}>{status}</Tag>
    </div>
  )
  return (
    <Frame>
      <div style={box}>
        <div style={{ fontSize: 11, color: '#8A94A0', marginBottom: 2 }}>Выполнено 1 из 3</div>
        {row('Ответить на заявки', 'Выполнено', true)}
        {row('Подготовить релиз', 'В работе', false)}
        {row('Сверить договор', 'К выполнению', false)}
      </div>
    </Frame>
  )
}

export function IllTeamCalendar() {
  const cell = (d: string, o: number, r: number) => (
    <div style={{ ...box, flex: 1, textAlign: 'center', padding: 6 }}>
      <div style={{ fontSize: 10, color: '#8A94A0' }}>{d}</div>
      <div style={{ fontSize: 12, fontWeight: 650, color: '#5B3FD1' }}>{o}</div>
      <div style={{ fontSize: 12, fontWeight: 650, color: '#1F7AE0' }}>{r}</div>
    </div>
  )
  return (
    <Frame>
      <div style={{ display: 'flex', gap: 6 }}>{cell('Пн', 5, 2)}{cell('Вт', 7, 1)}{cell('Ср', 3, 4)}{cell('Чт', 8, 0)}{cell('Пт', 4, 3)}</div>
      <div style={{ fontSize: 11, color: '#8A94A0', marginTop: 6 }}>
        <span style={{ color: '#5B3FD1' }}>■</span> в офисе &nbsp; <span style={{ color: '#1F7AE0' }}>■</span> удалённо
      </div>
    </Frame>
  )
}

export function IllMyStats() {
  const bar = (label: string, used: number, limit: number) => (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}><span>{label}</span><b>{used} из {limit}</b></div>
      <div style={{ height: 8, background: '#ECEFEE', borderRadius: 4, overflow: 'hidden', marginTop: 3 }}>
        <span style={{ display: 'block', width: `${(used * 100) / limit}%`, height: '100%', background: '#1F7AE0' }} />
      </div>
    </div>
  )
  return <Frame><div style={box}>{bar('Удалёнка на этой неделе', 1, 2)}{bar('Удалёнка в этом месяце', 3, 8)}</div></Frame>
}
