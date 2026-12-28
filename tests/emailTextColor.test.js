import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { addEmailTextColor } from '../src/emailTextColor';

afterEach(() => document.body.replaceChildren());

function setup() {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const doc = frame.contentDocument;
  doc.body.innerHTML = '<p>Первое слово</p>';
  const el = doc.querySelector('p');
  const range = doc.createRange();
  range.setStart(el.firstChild, 7);
  range.setEnd(el.firstChild, 12);
  doc.getSelection().addRange(range);
  doc.queryCommandValue = () => 'rgb(0, 15, 255)';
  const rte = { doc, el, selection: () => doc.getSelection(), exec: vi.fn() };
  const editor = { on: vi.fn(), RichTextEditor: { add: vi.fn() } };
  addEmailTextColor(editor);
  const [name, action] = editor.RichTextEditor.add.mock.calls[0];
  expect(name).toBe('foreColor');
  const form = action.icon;
  document.body.append(form);
  form.addEventListener(action.event, () => action.result(rte));
  action.update(rte);
  return { input: form.querySelector('input'), button: form.querySelector('button'), rte };
}

it.each([
  ['#1f4F82', '#1F4F82'], [' 00bb44 ', '#00BB44'], ['#abc', '#AABBCC'], ['F00', '#FF0000'],
  ['#1с475с', '#1C475C'], ['#1c\u200b475c', '#1C475C'],
])(
  'restores the iframe selection and applies %s', (value, expected) => {
    const { input, button, rte } = setup();
    expect(input.value).toBe('#000FFF');
    input.focus();
    rte.selection().removeAllRanges();
    fireEvent.input(input, { target: { value } });
    fireEvent.click(button);
    expect(rte.selection().toString()).toBe('слово');
    expect(rte.exec).toHaveBeenCalledWith('foreColor', expected);
  },
);

it('rejects invalid colors without changing the text', () => {
  const { input, button, rte } = setup();
  for (const value of ['', '#1234', '1234567', 'red', '#xyz', '#fff;color:red']) {
    fireEvent.input(input, { target: { value } });
    expect(input.validity.valid).toBe(false);
    fireEvent.click(button);
  }
  expect(rte.exec).not.toHaveBeenCalled();
});
