import { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import { Alert, Button, Empty, Modal, Space, Tag, Typography } from 'antd';
import { previewImages } from '../previewImages';
import { ReloadOutlined } from '@ant-design/icons';
import { statusLabels, statusColors } from '../domain';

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
export const pager = (data, onChange) => ({ current: data?.current_page || 1, total: data?.total || 0, pageSize: data?.per_page || 25, showSizeChanger: false, showTotal: total => `Всего: ${total}`, onChange });
export function Preview({ message, onClose }) {
  const title = message.name || message.subject || 'Предпросмотр письма';
  const { html, warning } = previewImages(message.html || '', message.editor_data);
  const imageSources = location.protocol === 'http:' ? 'http: https: data:' : 'https: data:';
  return <Modal open className="mail-preview-modal" title={title} width="100%" footer={null} onCancel={onClose}>
    {warning && <Alert type="warning" showIcon message="Некоторые изображения могут не попасть в письмо. Для отправки укажите для них публичные HTTPS-адреса."/>}
    <iframe title={title} className="mail-preview" sandbox="" referrerPolicy="no-referrer" srcDoc={`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${imageSources}; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https:;"><meta name="referrer" content="no-referrer">${html || '<p style="font:16px sans-serif;color:#778;padding:32px">Здесь появится письмо</p>'}`} />
  </Modal>;
}
