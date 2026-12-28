import { useEffect, useState } from 'react';
import { Alert, Button, Form, Spin } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { request } from '../api';
import { filters, number } from '../domain';

export function listFilters(values) {
  const conditions = { sources: values.sources };
  for (const key of Object.keys(filters)) {
    if (values[key]?.length) conditions[key] = values[key].map(Number);
  }
  return conditions;
}

export default function ListAudiencePreview({ form, companyId, listId }) {
  // Ignore name changes and search text inside the pickers. Preserve legacy manager IDs.
  const conditions = Form.useWatch(listFilters, { form, preserve: true });
  const body = conditions?.sources?.length
    ? JSON.stringify({ company_id: companyId, list_id: listId, filters: conditions }) : '';
  return <AudiencePreview key={body} body={body}/>;
}

export function CampaignAudiencePreview({ companyId, listIds, category, additionalEmails = [] }) {
  if (!listIds?.length && !additionalEmails.length) return null;
  const body = JSON.stringify({
    company_id: companyId, list_ids: [...(listIds || [])].map(Number).sort((a, b) => a - b),
    ...(additionalEmails.length && { additional_emails: [...additionalEmails].sort() }),
  });
  return <AudiencePreview key={body} body={body} category={category}/>;
}

function AudiencePreview({ body, category }) {
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!body) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const counts = await request('lists/preview', { method: 'POST', data: JSON.parse(body), signal });
        if (!signal.aborted) setResult({ body, retry, counts });
      } catch (error) {
        if (!signal.aborted) setResult({ body, retry, error });
      }
    }, 650);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [body, retry]);

  const current = result?.body === body && result?.retry === retry ? result : null;
  const counts = current?.counts;
  return <section className="list-preview" aria-label="Предварительный подсчёт" aria-live="polite">
    <div className="list-preview-head">
      <strong>Предварительный подсчёт</strong>
      {body && !current && <span><Spin size="small"/> Считаем адресатов…</span>}
      {counts && <Button size="small" type="link" icon={<ReloadOutlined/>} onClick={() => setRetry(n => n + 1)}>Обновить</Button>}
    </div>
    {!body ? <span className="muted">Выберите хотя бы один источник.</span>
      : current?.error ? <Alert type="warning" showIcon message="Не удалось посчитать адресатов"
        description={current.error.status === 404 ? 'Список недоступен. Обновите страницу и проверьте выбор.' : current.error.message}
        action={<Button size="small" onClick={() => setRetry(n => n + 1)}>Повторить</Button>}/>
      : <>
        <dl className="list-counts">
          <div><dt>Уникальные email</dt><dd>{counts ? number(counts.unique) : '—'}</dd></div>
          {[['general', 'Новости и предложения'], ['seminar', 'Семинары']].map(([key, label]) =>
            <div key={key} className={category === key ? 'selected-category' : undefined}>
              <dt>{label}{category === key && <strong> · К отправке</strong>}</dt>
              <dd>{counts ? number(counts[key]) : '—'}</dd>
            </div>)}
        </dl>
        <div className="muted">{category && 'Повторяющиеся адреса объединены, исключения всех списков учтены. '}В обеих категориях учтены отписки и блокировки. Итоговое число уточняется при подготовке рассылки.</div>
      </>}
  </section>;
}
