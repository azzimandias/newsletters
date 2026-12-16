import { expect, it } from 'vitest';
import grapesjs from 'grapesjs';
import { localPreviewImages, previewImages } from '../src/previewImages';
import { apiUrl } from '../src/api';

it('uses the ERP image route only for mailing assets and preserves email layout', () => {
  const tokens = ['aB12'.repeat(16), '8'.repeat(64)];
  const prefix = 'https://st.arstel.com/api/mailings/public/image/';
  const html = `<!DOCTYPE html><html><head><style>body{margin:0}</style></head>
    <body style="color:red">${tokens.map(token => `<img src="${prefix}${token}">`).join('')}
    <a href="${prefix}${tokens[0]}">Link</a><img src="https://example.org/logo.png"></body></html>`;
  const result = localPreviewImages(html);
  for (const token of tokens) {
    expect(result).toContain(`src="${new URL(apiUrl('public/image/' + token), location.href).href}"`);
  }
  expect(result).toContain('<body style="color:red">');
  expect(result).toContain('<style>body{margin:0}</style>');
  expect(result).toContain(`href="${prefix}${tokens[0]}"`);
  expect(result).toContain('src="https://example.org/logo.png"');
  expect(localPreviewImages('<img src="https://example.org/api/mailings/public/image/invalid">')).toBe('<img src="https://example.org/api/mailings/public/image/invalid">');
});

it('restores a stripped GIF from a serialized GrapesJS project without replacing a valid image', () => {
  const editor = grapesjs.init({ headless: true, storageManager: false });
  try {
    const gif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
    editor.setComponents(`<table><tr><td><img src="https://example.org/a.png"><img src="${gif}"></td></tr></table>`);
    const project = JSON.stringify(editor.getProjectData());
    const result = previewImages('<img src="https://example.org/new.png"><img alt="GIF">', project);
    expect(result.html).toContain('https://example.org/new.png');
    expect(result.html).toContain(gif);
    expect(result.warning).toBe(true);
  } finally {
    editor.destroy();
  }
});

it('preserves complete email HTML and rejects unsafe sources and mismatched layouts', () => {
  const html = '<html><body><img src="https://example.org/logo.png"></body></html>';
  expect(previewImages(html)).toEqual({ html, warning: false });
  const components = [{ type: 'image', src: 'javascript:alert(1)' }];
  expect(previewImages('<img>', { components }).html).toBe('<img>');
  components[0].src = 'https://example.org/logo.png';
  expect(previewImages('<img><img>', { components }).html).toBe('<img><img>');
});
