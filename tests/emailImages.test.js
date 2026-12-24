import { expect, it } from 'vitest';
import grapesjs from 'grapesjs';
import newsletter from 'grapesjs-preset-newsletter';
import { emailImage } from '../src/emailImages';

it('keeps new uploads and image blocks flush in the saved project and exported email', () => {
  const editor = grapesjs.init({ headless: true, storageManager: false, plugins: [newsletter] });
  try {
    editor.setComponents('<div style="text-align:center"></div>');
    const row = editor.getWrapper().components().at(0);
    const block = editor.BlockManager.get('image');
    row.append(emailImage({ src: 'https://example.org/top.png' }));
    const [image] = row.append(emailImage(block.getContent()));
    image.set('src', 'https://example.org/bottom.png');
    editor.loadProjectData(JSON.parse(JSON.stringify(editor.getProjectData())));

    const html = editor.runCommand('gjs-get-inlined-html');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelector('div').style.textAlign).toBe('center');
    const [top, bottom] = doc.images;
    expect(top.nextSibling).toBe(bottom);
    for (const img of [top, bottom]) {
      expect(img.style.verticalAlign).toBe('top');
      expect(img.style.maxWidth).toBe('100%');
    }
    expect(bottom.style.color).toBe('black');
  } finally {
    editor.destroy();
  }
});
