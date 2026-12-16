import { expect, it } from 'vitest';
import grapesjs from 'grapesjs';
import { previewImages } from '../src/previewImages';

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
