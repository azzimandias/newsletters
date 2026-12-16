import { apiUrl, jsonValue } from './api';

export function localPreviewImages(html) {
  // Keep the email's head and body attributes. Detached documents don't fetch images.
  const doc = document.implementation.createHTMLDocument('');
  doc.documentElement.innerHTML = html;
  const base = new URL(apiUrl('public/image/'), location.href);
  if (location.protocol === 'https:' && base.protocol !== 'https:') return html;
  let changed = false;
  for (const image of doc.images) {
    const src = image.getAttribute('src') || '';
    const match = /^https:\/\/[^/\s?#]+\/api\/mailings\/public\/image\/([a-zA-Z0-9]{64})$/.exec(src);
    if (!match) continue;
    const local = new URL(match[1], base).href;
    if (local === src) continue;
    image.setAttribute('src', local);
    changed = true;
  }
  return changed ? doc.documentElement.outerHTML : html;
}

export function previewImages(html, editorData) {
  // Parse in an inert template so the parent page never loads email resources.
  const template = document.createElement('template');
  template.innerHTML = html;
  const images = [...template.content.querySelectorAll('img')];
  const missing = images.some(image => !image.getAttribute('src')?.trim());
  const warning = images.some(image => !/^https:\/\//i.test(image.getAttribute('src') || ''));
  if (!missing || !editorData) return { html, warning };

  const project = jsonValue(editorData);
  const page = project.pages?.[0];
  const sources = [];
  function collect(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'image' || node.tagName === 'img') {
      sources.push(node.src || node.attributes?.src);
    }
    if (Array.isArray(node.components)) node.components.forEach(collect);
  }
  collect(page?.frames?.[0]?.component ?? page?.component ?? project);
  // GrapesJS exports images in document order. Never guess across different layouts.
  if (sources.length !== images.length) return { html, warning };
  images.forEach((image, index) => {
    const src = sources[index];
    if (!image.getAttribute('src')?.trim() && typeof src === 'string' &&
        /^(https?:\/\/|data:image\/(png|gif|jpe?g|webp);base64,)/i.test(src)) {
      image.setAttribute('src', src);
    }
  });
  return { html: template.innerHTML, warning };
}
