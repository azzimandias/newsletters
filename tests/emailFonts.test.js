import { expect, it } from 'vitest';
import grapesjs from 'grapesjs';
import newsletter from 'grapesjs-preset-newsletter';
import { addEmailFonts, withFontLink, withoutFontLink } from '../src/emailFonts';

it('keeps the built-in fonts and adds four font stacks to the newsletter editor', () => {
  const editor = grapesjs.init({ headless: true, storageManager: false, plugins: [newsletter] });
  try {
    addEmailFonts(editor);
    const options = editor.StyleManager.getProperty('typography', 'font-family').getOptions();
    expect(options.map(option => option.label)).toContain('Arial');
    expect(options.slice(-4).map(option => option.id)).toEqual(
      ['Roboto', 'Open Sans', 'Montserrat', 'Inter'].map(name => `${name}, Arial, sans-serif`)
    );
    editor.setComponents('<p>Новости</p>');
    editor.getWrapper().components().at(0).setStyle({ 'font-family': options.at(-3).id });
    const exported = withFontLink(editor.runCommand('gjs-get-inlined-html'));
    expect(exported).toContain('family=Open+Sans');
    expect(exported).toContain('Open Sans, Arial, sans-serif');
  } finally {
    editor.destroy();
  }
});

it('loads only used web fonts once and leaves system fonts alone', () => {
  const html = '<p style="font-family: Open Sans, Arial, sans-serif">Новости</p><p style="font-family:Inter, Arial">Текст</p>';
  const result = withFontLink(html);
  expect(result).toContain('family=Open+Sans');
  expect(result).toContain('family=Inter');
  expect(result).not.toContain('Roboto');
  expect(withFontLink(result)).toBe(result);
  expect(withoutFontLink(result)).toBe(html);
  expect(withFontLink('<p style="font-family:Arial">Inter</p>')).toBe('<p style="font-family:Arial">Inter</p>');
});
