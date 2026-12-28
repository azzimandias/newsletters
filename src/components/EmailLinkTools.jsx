import { useEffect, useState } from 'react';
import { Checkbox, Input, Space } from 'antd';
import { cssColorToHex, hexColor } from '../emailTextColor';

function readStyle(link) {
  const el = link.getEl();
  const style = el?.ownerDocument.defaultView.getComputedStyle(el);
  return {
    color: cssColorToHex(style?.color || ''),
    underline: style?.textDecorationLine.includes('underline') ?? false,
  };
}

function styleLink(link, property, value) {
  link.addStyle({ [property]: value });
  // Inline formatting inside the link can override the anchor's own style.
  link.forEachChild(child => {
    if (child.is('textnode')) return;
    const tag = child.get('tagName');
    const overrides = property === 'color'
      ? tag === 'font' && child.getAttributes().color
      : tag === 'u' || child.getStyle()['text-decoration-line'];
    if (overrides || child.getStyle()[property]) child.addStyle({ [property]: value });
  });
}

export default function EmailLinkTools({ editor, link }) {
  const [style, setStyle] = useState(() => readStyle(link));
  const [draft, setDraft] = useState(null);
  const color = hexColor(draft ?? style.color);

  useEffect(() => {
    // Read the canvas after GrapesJS updates its stylesheet, including undo/redo.
    let frame;
    function refresh() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setStyle(readStyle(link)));
    }
    refresh();
    editor.on('styleable:change undo redo', refresh);
    return () => {
      cancelAnimationFrame(frame);
      editor.off('styleable:change undo redo', refresh);
    };
  }, [editor, link]);

  function applyColor(value) {
    if (value) {
      setStyle(previous => ({ ...previous, color: value }));
      styleLink(link, 'color', value);
    }
    setDraft(null);
  }

  return <Space className="email-link-tools" wrap>
    <span>Цвет ссылки</span>
    <Input aria-label="Цвет ссылки (HEX)" placeholder="#RRGGBB" value={draft ?? style.color}
      prefix={<input type="color" aria-label="Выбрать цвет ссылки" value={(color || style.color || '#000000').toLowerCase()}
        onChange={event => applyColor(event.target.value.toUpperCase())}/>}
      status={draft !== null && !color ? 'error' : undefined}
      onChange={event => setDraft(event.target.value)}
      onPressEnter={event => { event.preventDefault(); event.currentTarget.blur(); }}
      onBlur={() => { if (draft !== null) applyColor(color); }}/>
    <Checkbox checked={style.underline}
      onChange={event => styleLink(link, 'text-decoration', event.target.checked ? 'underline' : 'none')}>
      Подчёркивание
    </Checkbox>
  </Space>;
}
