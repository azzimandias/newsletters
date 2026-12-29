import { useRef, useState } from 'react';
import { Card, Modal, Select, Space, Statistic, Table, Tag } from 'antd';
import { get } from '../api';
import { useLoad } from '../hooks';
import { date, eventActor, number, reasons, statusLabels } from '../domain';
import { Failure, pager, Status } from '../components/Common';
import SendingMonitor from '../components/SendingMonitor';

const tableClass = 'campaigns-table campaign-list';
const resultsTableClass = `${tableClass} results-table`;
const visibleEventRows = 10;
const recipientPageSizes = [10, 20, 50, 100];
const recipientPageSizeKey = 'mailings.results.recipientPageSize';

function readRecipientPageSize() {
  try {
    const saved = Number(window.localStorage.getItem(recipientPageSizeKey));
    if (recipientPageSizes.includes(saved)) return saved;
  } catch {
    // Browser settings may block local storage.
  }
  return recipientPageSizes[0];
}

const actionLabels = { open: 'Открытие', click: 'Переход', unsubscribe: 'Отписка зарегистрирована' };
const actions = [
  { value: '', label: 'Все действия' },
  { value: 'open', label: 'Открывали письмо' },
  { value: 'click', label: 'Переходили по ссылкам' },
  { value: 'unsubscribe', label: 'Отписались' },
];
const statuses = [
  { value: '', label: 'Все состояния' },
  ...['pending', 'processing', 'retry_wait', 'submitted', 'failed', 'unknown', 'skipped', 'cancelled']
    .map(value => ({ value, label: statusLabels[value] })),
];

function ActivityStat({ title, value, onShow }) {
  return <Statistic title={title} value={value || 0} formatter={count => Number(count) > 0
    ? <button type="button" className="activity-count" onClick={onShow} title="Показать адресатов" aria-label={`${title} · показать адресатов`}>
      {number(count)}
    </button> : '0'}/>;
}

function contactInfo({ variables: v }) {
  const name = [v?.last_name, v?.first_name, v?.middle_name].filter(Boolean).join(' ');
  return [name, v?.organization].filter(Boolean).join(' · ');
}

function RecipientDetails({ id, recipient, onClose }) {
  const [page, setPage] = useState(1);
  const base = `campaigns/${id}/recipients/${recipient.id}`;
  const activity = useLoad(signal => get(`${base}/activity`, { page }, signal), [base, page], 15000);
  const attempts = useLoad(signal => get(`${base}/attempts`, {}, signal), [base]);
  const contact = contactInfo(recipient);
  return <Modal className="attempts-table-modal" open title={<>{recipient.email}
    {contact && <div className="muted recipient-contact">{contact}</div>}</>}
    width={860} footer={null} onCancel={onClose}>
    <h3 className="activity-heading">Действия адресата</h3>
    <Failure error={activity.error} retry={activity.refresh}/>
    <Table className={tableClass} size="small" rowKey={row => `${row.type}-${row.id}`}
      loading={activity.loading} dataSource={activity.data?.data || []}
      locale={{ emptyText: 'Открытий, переходов и отписок пока нет' }}
      pagination={{ ...pager(activity.data, setPage), hideOnSinglePage: true }} scroll={{ x: 620 }}
      columns={[
        { title: 'Время · МСК', dataIndex: 'created_at', render: date, width: 155 },
        { title: 'Действие', dataIndex: 'type', render: value => actionLabels[value] || value, width: 195 },
        { title: 'Ссылка', dataIndex: 'url', render: url => url ? <span className="activity-url">{url}</span> : '—' },
      ]}/>
    <h3 className="activity-heading">Попытки отправки</h3>
    <Failure error={attempts.error} retry={attempts.refresh}/>
    <Table className={tableClass} size="small" rowKey="id" loading={attempts.loading}
      dataSource={attempts.data?.data || []} pagination={false} scroll={{ x: 'max-content' }}
      columns={[
        { title: 'Начало · МСК', dataIndex: 'started_at', render: date },
        { title: 'Результат', dataIndex: 'status', render: value => <Status value={value}/> },
        { title: 'Код', dataIndex: 'error_code' },
        { title: 'Message-ID', dataIndex: 'message_id', render: value => <span className="mono">{value}</span> },
      ]}/>
  </Modal>;
}

export default function Results({ id, version, canManageSmtp = false }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(readRecipientPageSize);
  const [status, setStatus] = useState('');
  const [filter, setFilter] = useState('');
  const [recipient, setRecipient] = useState(null);
  const resultsRef = useRef(null);
  const linkId = filter.startsWith('link:') ? filter.slice(5) : undefined;
  const stats = useLoad(signal => get(`campaigns/${id}/statistics`, {}, signal), [id, version?.id], 7000);
  const recipients = useLoad(signal => get(`campaigns/${id}/results`, {
    page, per_page: pageSize, status, activity: linkId ? 'click' : filter, link_id: linkId,
  }, signal), [id, page, pageSize, status, filter], 7000);
  const journal = useLoad(signal => get(`campaigns/${id}/journal`, {}, signal), [id], 10000);
  const tracking = stats.data?.tracking || [];
  const links = stats.data?.links || [];
  const events = journal.data?.data || [];

  function changeRecipientPage(nextPage, nextSize) {
    if (nextSize === pageSize) return setPage(nextPage);
    setPage(1);
    setPageSize(nextSize);
    try {
      window.localStorage.setItem(recipientPageSizeKey, String(nextSize));
    } catch {
      // Keep the selected size in memory when storage is unavailable.
    }
  }

  function showRecipients(value) {
    setStatus('');
    setFilter(value);
    setPage(1);
    resultsRef.current?.scrollIntoView?.({ block: 'start' });
  }

  return <><Failure error={stats.error} retry={stats.refresh}/><div className="stat-grid">
    <Card><Statistic title="К отправке в снимке" value={version?.recipient_count || 0} formatter={number}/></Card>
    <Card><Statistic title="Ожидают" value={Number(stats.data?.sending.pending || 0) + Number(stats.data?.sending.retry_wait || 0)} formatter={number}/></Card>
    <Card><Statistic title="Передано SMTP" value={stats.data?.sending.submitted || 0} formatter={number}/></Card>
    <Card><Statistic title="Ошибки / неизвестно" value={`${number(stats.data?.sending.failed)} / ${number(stats.data?.sending.unknown)}`}/></Card>
    <Card><Statistic title="Доставлено / возвраты" value={`${number(stats.data?.delivery.delivered)} / ${number(stats.data?.delivery.bounced)}`}/></Card>
    <Card><ActivityStat title="Отписки" value={stats.data?.unsubscribes} onShow={() => showRecipients('unsubscribe')}/></Card>
  </div>
  <p className="muted">Передача SMTP не означает доставку. Доставка и возвраты появляются при получении подтверждённых событий почтового сервера.</p>
  {stats.data?.monitor && <SendingMonitor key={id} id={id} monitor={stats.data.monitor}
    retries={stats.data.sending.retry_wait} canManage={canManageSmtp} stale={!!stats.error}
    onRefresh={() => { stats.refresh(); journal.refresh(); }}/>}
  <Card className="table-card editor-table-card" title="Вовлечённость">
    <div className="engagement-summary">
      <div className="stat-grid four">
        {['open', 'click'].flatMap(type => {
          const row = tracking.find(t => t.type === type);
          return [
            <ActivityStat key={type} title={type === 'open' ? 'Все открытия' : 'Все переходы'}
              value={row?.total} onShow={() => showRecipients(type)}/>,
            <ActivityStat key={`${type}unique`} title={type === 'open' ? 'Открывшие адресаты' : 'Перешедшие адресаты'}
              value={row?.unique_recipients} onShow={() => showRecipients(type)}/>,
          ];
        })}
      </div>
      <p className="muted">Нажмите на подчёркнутое число, чтобы увидеть адресатов. Почтовые роботы могут открывать письма и ссылки, а блокировка картинок скрывает часть открытий.</p>
    </div>
  </Card>
  <div ref={resultsRef} className="recipient-results">
    <Card className="table-card editor-table-card" title="Результат по адресатам"
      extra={<Space wrap>
        <Select aria-label="Действия адресатов" style={{ width: 205 }} value={filter}
          onChange={value => { setFilter(value); setPage(1); }}
          options={linkId ? [...actions, { value: filter, label: `Переход по ссылке № ${linkId}` }] : actions}/>
        <Select aria-label="Состояние отправки" style={{ width: 190 }} value={status}
          onChange={value => { setStatus(value); setPage(1); }} options={statuses}/>
      </Space>}>
      {linkId && <div className="members-toolbar activity-url">
        <Tag closable onClose={() => { setFilter(''); setPage(1); }}>Ссылка № {linkId}</Tag>
        {links.find(link => String(link.link_id) === linkId)?.url}
      </div>}
      <Failure error={recipients.error} retry={recipients.refresh}/>
      <Table className={resultsTableClass} rowKey="id" dataSource={recipients.data?.data || []}
        pagination={{
          ...pager(recipients.data, changeRecipientPage),
          pageSize, pageSizeOptions: recipientPageSizes, showSizeChanger: true,
          hideOnSinglePage: pageSize === recipientPageSizes[0],
          locale: { items_per_page: 'строк', page_size: 'Строк на странице' },
        }}
        loading={recipients.loading} scroll={{ x: 'max-content' }}
        columns={[
          { title: 'Email · история', dataIndex: 'email', render: (email, row) => {
            const contact = contactInfo(row);
            return <><button className="text-button" onClick={() => setRecipient(row)}>{email}</button>
              {contact && <div className="muted recipient-contact" title={contact}>{contact}</div>}</>;
          } },
          { title: 'Открытия', dataIndex: 'open_count', render: number },
          { title: 'Переходы', dataIndex: 'click_count', render: number },
          { title: 'Отписка · МСК', dataIndex: 'unsubscribed_at', render: time => time
            ? <Tag color="volcano" title="Время регистрации отписки в ERP">{date(time)}</Tag> : '—' },
          { title: 'Отправка', dataIndex: 'status', render: value => <Status value={value}/> },
          { title: 'Доставка', dataIndex: 'delivery_status', render: value => value === 'unknown' ? 'Нет сведений' : <Status value={value}/> },
          { title: 'Причина', dataIndex: 'reason', render: value => reasons[value] || value || '—' },
          { title: 'Попыток', dataIndex: 'attempt_count', render: number },
          { title: 'Передано · МСК', dataIndex: 'submitted_at', render: date },
        ]}/>
    </Card>
  </div>
  {links.length > 0 && <Card className="table-card editor-table-card" title="Переходы по ссылкам">
    <Table className={resultsTableClass} rowKey="link_id" size="small"
      pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }} dataSource={links} scroll={{ x: 640 }} columns={[
        { title: 'Ссылка', render: (_, row) => <button className="text-button activity-url"
          onClick={() => showRecipients(`link:${row.link_id}`)}>{row.url || `№ ${row.link_id}`}</button> },
        { title: 'Всего переходов', dataIndex: 'total', render: number, width: 140 },
        { title: 'Уникальных адресатов', dataIndex: 'unique_recipients', render: number, width: 180 },
      ]}/>
  </Card>}
  <Card className="table-card editor-table-card" title="Последние события рассылки">
    <Failure error={journal.error} retry={journal.refresh}/>
    <Table className={resultsTableClass} size="small" rowKey="id" dataSource={events} pagination={false}
      scroll={{ x: 'max-content', y: events.length > visibleEventRows ? `calc(${visibleEventRows} * var(--ui-row-height))` : undefined }}
      columns={[
        { title: 'Время · МСК', dataIndex: 'created_at', render: date },
        { title: 'Действие', dataIndex: 'action', render: eventLabel },
        { title: 'Пользователь', dataIndex: 'actor_id', render: eventActor },
      ]}/>
  </Card>
  {recipient && <RecipientDetails id={id} recipient={recipient} onClose={() => setRecipient(null)}/>}
  </>;
}

export const eventLabels = { 'campaign.created': 'Создан черновик', 'campaign.edited': 'Изменён черновик', 'campaign.preparing': 'Подготовка аудитории', 'campaign.confirmed': 'Подтверждён запуск', 'campaign.started': 'Начата отправка', 'campaign.pause': 'Пауза', 'campaign.resume': 'Возобновление', 'campaign.cancel': 'Отмена', 'campaign.draft': 'Возврат в черновик', 'campaign.completed': 'Отправка завершена', 'campaign.auto_paused': 'Автоматическая пауза', 'campaign.copied': 'Создана копия', 'campaign.test_requested': 'Запрошен тест', 'campaign.test_checked': 'Тест проверен', 'campaign.smtp_limit_changed': 'Изменён лимит SMTP', 'recipient.feedback': 'Получен результат SMTP' };
export const eventLabel = value => eventLabels[value] || value;
