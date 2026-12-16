import { jsonValue } from './api';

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
