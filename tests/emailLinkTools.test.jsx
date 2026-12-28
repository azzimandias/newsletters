import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import grapesjs from 'grapesjs';
import newsletter from 'grapesjs-preset-newsletter';
import EmailLinkTools from '../src/components/EmailLinkTools';
import { exportEmailHtml } from '../src/emailHtml';

let editor;
afterEach(() => {
  cleanup();
  editor?.destroy();
});

it('styles a single mail link and preserves its address and formatting on reload', () => {
  editor = grapesjs.init({ headless: true, storageManager: false, plugins: [newsletter] });
  editor.setComponents('<p><a href="mailto:info@example.org"><font color="#0000ee">Почта</font></a> <a href="https://example.org">Сайт</a></p>');
  const link = editor.getWrapper().findType('link')[0];
  const element = document.createElement('a');
  element.style.cssText = 'color: rgb(0, 0, 238); text-decoration-line: underline';
  vi.spyOn(link, 'getEl').mockReturnValue(element);
  const tools = render(<EmailLinkTools editor={editor} link={link}/>);
  const hex = tools.getByRole('textbox', { name: 'Цвет ссылки (HEX)' });
  expect(hex.value).toBe('#0000EE');
  const picker = tools.getByLabelText('Выбрать цвет ссылки');
  fireEvent.input(picker, { target: { value: '#aa4411' } });
  fireEvent.change(picker);
  expect(hex.value).toBe('#AA4411');
  expect(link.getStyle().color).toBe('#AA4411');
  fireEvent.change(hex, { target: { value: '#1с475с' } });
  fireEvent.blur(hex);
  fireEvent.click(tools.getByRole('checkbox'));
  tools.unmount();

  const project = JSON.parse(JSON.stringify(editor.getProjectData()));
  editor.loadProjectData(project);
  const doc = new DOMParser().parseFromString(exportEmailHtml(editor), 'text/html');
  const [mail, site] = doc.links;
  expect(mail.getAttribute('href')).toBe('mailto:info@example.org');
  expect(mail.style.color).toBe('rgb(28, 71, 92)');
  expect(mail.querySelector('font').style.color).toBe(mail.style.color);
  expect(mail.style.textDecoration).toBe('none');
  expect(site.style.color).toBe('');
  expect(site.style.textDecoration).toBe('');
});
