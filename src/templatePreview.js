import { fitEmailImages } from './emailImages.js';

// Only raw templates need the sample. Laravel adds its own footer for recipient previews and sends.
export function templatePreviewHtml(html) {
  if (!html.trim()) return '';
  const doc = document.implementation.createHTMLDocument('');
  doc.documentElement.innerHTML = html;
  fitEmailImages(doc);
  doc.body.insertAdjacentHTML('beforeend', `
    <p align="center" style="margin:16px 0;text-align:center;font:12px/18px Arial,sans-serif;color:#707070">
      <span style="font-size:12px;color:#707070;text-decoration:underline">Отписаться от рассылок этой компании</span>
    </p>`);
  return doc.documentElement.outerHTML;
}
