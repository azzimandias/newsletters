import { useState } from 'react';
import { Alert, Button, Card, InputNumber, Modal, Tag } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import { patch } from '../api';
import { date, number, statusLabels } from '../domain';

function stateBadge(monitor) {
  if (!monitor.connection) return ['red', 'Подключение недоступно'];
  if (!monitor.connection.enabled) return ['red', 'Подключение отключено'];
  if (monitor.status !== 'running') return ['default', statusLabels[monitor.status]];
  if (monitor.errors) return ['orange', 'Есть ошибки передачи'];
  if (monitor.accepted) return ['green', 'Есть успешные передачи'];
  return monitor.window_seconds < 60 ? ['blue', 'Ожидаем первые передачи'] : ['orange', 'Нет передач за период'];
}

function LimitDialog({ id, snapshot, onCancel, onSaved }) {
  const [value, setValue] = useState(snapshot.connection.per_minute);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const valid = Number.isInteger(value) && value >= 1 && value <= 60;
  const changed = value !== snapshot.connection.per_minute;
  const interval = valid ? Math.ceil(60 / value) : null;
  async function save() {
    if (!valid || !changed || saving || error?.status === 409) return;
    setSaving(true);
    setError(null);
    try {
      await patch(`campaigns/${id}/smtp-limit`, {
        version_id: snapshot.version_id, expected_per_minute: snapshot.connection.per_minute, per_minute: value,
      });
      onSaved();
    } catch (e) {
      setError(e);
      setSaving(false);
    }
  }
  return <Modal open title="Изменить лимит SMTP" okText="Сохранить" cancelText="Отмена"
    confirmLoading={saving} onOk={save} onCancel={() => !saving && onCancel(error?.status === 409)}
    okButtonProps={{ disabled: !valid || !changed || error?.status === 409 }}>
    <p>Сейчас для подключения «{snapshot.connection.name}» установлено {snapshot.connection.per_minute} писем/мин.</p>
    <Alert type="warning" showIcon message="Изменение затронет все рассылки и тестовые письма через это подключение."/>
    <div className="smtp-limit-field">
      <label htmlFor="smtp-limit">Лимит писем в минуту</label>
      <InputNumber id="smtp-limit" min={1} max={60} value={value} onChange={setValue}
        onPressEnter={save} disabled={saving || error?.status === 409}/>
    </div>
    <p className="muted">{valid
      ? `Интервал между попытками — от ${interval} с. Максимум при таком интервале — ${number(Math.round(600 / interval) / 10)} писем/мин.`
      : 'Введите целое число от 1 до 60.'}</p>
    {error && <Alert type="error" showIcon message={error.status === 409
      ? 'Лимит или версия рассылки уже изменились. Закройте окно и проверьте актуальные данные.' : error.message}/>}
  </Modal>;
}

export default function SendingMonitor({ id, monitor, retries, canManage, onRefresh, stale }) {
  const [editing, setEditing] = useState(null);
  const { connection, status, actual_per_minute, avg_ms, estimated_finish, window_seconds } = monitor;
  const [color, label] = stateBadge(monitor);
  const period = window_seconds < 300 ? 'с начала отправки' : 'за 5 мин';
  const eta = estimated_finish ? date(estimated_finish)
    : status === 'running' && window_seconds < 60 && monitor.remaining ? 'После 1 мин' : '—';
  const metrics = [
    ['Скорость, писем/мин', number(actual_per_minute)],
    ['Среднее время передачи', avg_ms == null ? '—' : `${number(avg_ms)} мс`],
    ['Ошибки / неизвестно', number(monitor.errors)],
    ['Ожидают повтора', number(retries)],
    ['Осталось передать', number(monitor.remaining)],
    ['Прогноз завершения · МСК', eta],
  ];
  return <Card className="smtp-monitor">
    <div className="smtp-header">
      <div><strong>Состояние отправки</strong>
        <Tag color={stale ? 'orange' : color}>{stale ? 'Данные устарели' : label}</Tag>
      </div>
      {connection && <div>
        <span>Общий лимит SMTP · <strong>{connection.per_minute} писем/мин</strong></span>
        {canManage && <Button size="small" icon={<EditOutlined/>} disabled={stale}
          onClick={() => setEditing(monitor)}>Изменить лимит</Button>}
      </div>}
    </div>
    <dl className="stat-grid smtp-metrics">{metrics.map(([title, value]) =>
      <div key={title}><dt>{title}</dt><dd>{value}</dd></div>)}</dl>
    <div className="muted">Передано SMTP {period} — {number(monitor.accepted)}. За этот период рассчитаны скорость, среднее время успешной передачи и число ошибок.
      {' '}Данные об очереди Postfix недоступны.</div>
    {editing && <LimitDialog id={id} snapshot={editing}
      onCancel={conflict => { setEditing(null); if (conflict) onRefresh(); }}
      onSaved={() => { setEditing(null); onRefresh(); }}/>}
  </Card>;
}
