import { createContext, useContext, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Alert, Button, Checkbox, Empty, Modal, Space, Tag, Typography } from 'antd';
import { localPreviewImages, previewImages } from '../previewImages';
import { templatePreviewHtml } from '../templatePreview';
import { ReloadOutlined } from '@ant-design/icons';
import { number, statusLabels, statusColors } from '../domain';

export function Status({ value }) { return <Tag color={statusColors[value]}>{statusLabels[value] || value || '—'}</Tag>; }
export function Failure({ error, retry }) {
  return error ? <Alert className="error-banner" type="error" showIcon message={error.message || 'Не удалось загрузить данные'} action={retry && <Button onClick={retry} icon={<ReloadOutlined />}>Повторить</Button>} /> : null;
}
export const ToolbarContext = createContext(null);
export function PageToolbar({ children }) {
  const target = useContext(ToolbarContext);
  return target ? createPortal(children, target) : children;
}

export function PageHead({ title, children }) {
  return <PageToolbar><div className="page-head ui-pagebar ui-pagebar--split"><h1>{title}</h1><Space wrap>{children}</Space></div></PageToolbar>;
}
export function Blank({ title = 'Пока ничего нет', description, children }) { return <div className="blank"><Empty description={<><h3>{title}</h3><p>{description}</p></>}>{children}</Empty></div>; }
export const pager = (data, onChange) => ({ current: data?.current_page || 1, total: data?.total || 0, pageSize: data?.per_page || 25, showSizeChanger: false, showTotal: total => `Всего: ${number(total)}`, onChange });
export function Preview({ message, onClose, template = false }) {
  const title = message.name || message.subject || 'Предпросмотр письма';
  const [usePublicUrls, setUsePublicUrls] = useState(false);
  const { html: source, warning } = useMemo(() => previewImages(message.html || '', message.editor_data), [message]);
  const original = useMemo(() => template ? templatePreviewHtml(source) : source, [source, template]);
  const local = useMemo(() => localPreviewImages(original), [original]);
  const html = usePublicUrls ? original : local;
  const imageSources = location.protocol === 'http:' ? 'http: https: data:' : 'https: data:';
  const header = <div className="mail-preview-header">
    <span>{title}</span>
    {local !== original && <Checkbox checked={usePublicUrls} onChange={event => setUsePublicUrls(event.target.checked)}>
      Загружать изображения по публичным ссылкам
    </Checkbox>}
  </div>;
  return <Modal open className="mail-preview-modal" title={header} width="100%" footer={null} onCancel={onClose}>
    {warning && <Alert type="warning" showIcon message="Некоторые изображения могут не попасть в письмо. Для отправки укажите для них публичные HTTPS-адреса."/>}
    <iframe title={title} className="mail-preview" sandbox="" referrerPolicy="no-referrer" srcDoc={`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${imageSources}; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https:;"><meta name="referrer" content="no-referrer">${html || '<p style="font:16px sans-serif;color:#778;padding:32px">Здесь появится письмо</p>'}`} />
  </Modal>;
}
