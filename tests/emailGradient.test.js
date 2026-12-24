import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent } from '@testing-library/react';
import grapesjs from 'grapesjs';
import newsletter from 'grapesjs-preset-newsletter';
import { addEmailGradient } from '../src/emailGradient';

let editor;

function openEditor(project) {
  editor = grapesjs.init({ headless: true, storageManager: false, plugins: [newsletter] });
  addEmailGradient(editor);
  if (project) editor.loadProjectData(project);
  else editor.setComponents('<table width="100%"><tr><td>Письмо</td></tr></table>');
  editor.trigger('load');
  editor.StyleManager.select(editor.getWrapper());
  const root = editor.StyleManager.render();
  document.body.append(root);
  return Object.fromEntries([...root.querySelectorAll('.email-gradient [name]')].map(field => [field.name, field]));
}

function closeEditor() {
  editor?.destroy();
  document.body.replaceChildren();
}

afterEach(closeEditor);

const exported = () => editor.runCommand('gjs-get-inlined-html');

it('edits both colors, direction and angle on the body and restores the controls after saving', async () => {
  const fields = openEditor();
  fireEvent.click(fields.enabled);
  fireEvent.change(fields.start, { target: { value: '#123456' } });
  fireEvent.change(fields.end, { target: { value: '#abcdef' } });
  fireEvent.change(fields.direction, { target: { value: '90' } });
  expect(fields.angle.value).toBe('90');
  fireEvent.change(fields.angle, { target: { value: '123' } });
  expect(fields.direction.value).toBe('custom');
  expect(exported()).toContain('background-image: linear-gradient(123deg, #123456, #abcdef)');
  expect(exported()).toContain('background-color: #123456');
  const project = JSON.parse(JSON.stringify(editor.getProjectData()));
  closeEditor();

  const restored = openEditor(project);
  await vi.waitFor(() => expect(restored.enabled.checked).toBe(true));
  expect(restored.angle.value).toBe('123');
  expect(restored.start.value).toBe('#123456');
  expect(restored.end.value).toBe('#abcdef');
  fireEvent.click(restored.enabled);
  expect(exported()).not.toContain('linear-gradient');
  expect(exported()).toContain('background-color: #123456');
});

it('keeps an independent fallback on a block and leaves existing image backgrounds intact', async () => {
  const fields = openEditor();
  const table = editor.getWrapper().components().at(0);
  table.addStyle({ 'background-color': '#6789ab' });
  editor.StyleManager.select(table);
  fireEvent.click(fields.enabled);
  expect(fields.start.value).toBe('#6789ab');
  editor.StyleManager.addStyleTargets({ 'background-color': '#012345' });
  fireEvent.change(fields.start, { target: { value: '#123456' } });
  expect(exported()).toContain('bgcolor="#012345"');
  expect(editor.getWrapper().getStyle()['background-image']).toBeUndefined();
  const cell = table.findType('cell')[0];
  cell.addStyle({ 'background-image': 'url(https://example.org/bg.png)' });
  editor.StyleManager.select(cell);
  await vi.waitFor(() => expect(fields.enabled.disabled).toBe(true));
  expect(fields.enabled.checked).toBe(false);
  expect(exported()).toContain('https://example.org/bg.png');
  editor.StyleManager.select(table);
  await vi.waitFor(() => expect(fields.enabled.checked).toBe(true));
  expect(fields.start.value).toBe('#123456');
});

it('protects images in imported background shorthand and re-enables the control on other blocks', () => {
  const fields = openEditor();
  const table = editor.getWrapper().components().at(0);
  table.addStyle({ background: '#ffffff url(https://example.org/bg.png) no-repeat' });
  editor.StyleManager.select(table);
  expect(fields.enabled.disabled).toBe(true);
  editor.StyleManager.select(editor.getWrapper());
  expect(fields.enabled.disabled).toBe(false);
});
