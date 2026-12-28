const hexLookalikes = { А: 'A', В: 'B', С: 'C', Е: 'E' };

export function hexColor(value) {
  // Pasted codes can include invisible separators or Cyrillic lookalikes.
  const clean = value.trim().replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[АВСЕ]/gi, letter => hexLookalikes[letter.toUpperCase()]);
  const digits = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(clean)?.[1];
  if (!digits) return '';
  return '#' + (digits.length === 3 ? digits.replace(/./g, '$&$&') : digits).toUpperCase();
}

export function cssColorToHex(color) {
  const rgb = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(color);
  return rgb ? '#' + rgb.slice(1).map(n => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()
    : hexColor(color);
}

export function addEmailTextColor(editor) {
  const form = document.createElement('form');
  form.className = 'email-text-color';
  form.innerHTML = `
    <label title="Цвет текста (HEX)">
      <span aria-hidden="true">A</span>
      <input aria-label="Цвет текста (HEX)" placeholder="#RRGGBB" autocomplete="off" spellcheck="false">
    </label>
    <button type="submit" title="Применить цвет" aria-label="Применить цвет">✓</button>`;
  const input = form.querySelector('input');
  const sample = form.querySelector('span');
  let range;

  function preview() {
    const color = hexColor(input.value);
    input.setCustomValidity(color ? '' : 'Введите HEX-код, например #1F4F82 или #ABC');
    sample.style.borderColor = color || 'transparent';
  }

  function sync(rte) {
    // The text lives in the canvas iframe, while the input takes focus outside it.
    const selection = rte.selection();
    range = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    input.value = cssColorToHex(rte.doc.queryCommandValue('foreColor'));
    preview();
  }

  input.addEventListener('input', preview);
  input.addEventListener('focus', () => input.select());
  form.addEventListener('submit', event => event.preventDefault());
  // GrapesJS runs the first action update before it positions the caret.
  editor.on('rte:enable', (_, rte) => sync(rte));
  editor.on('rte:disable', () => { range = null; });
  editor.RichTextEditor.add('foreColor', {
    icon: form,
    attributes: { class: 'email-text-color-action' },
    event: 'submit',
    update: sync,
    result(rte) {
      const color = hexColor(input.value);
      if (!color || !range || !rte.el.contains(range.commonAncestorContainer)) return;
      rte.el.focus({ preventScroll: true });
      const selection = rte.selection();
      selection.removeAllRanges();
      selection.addRange(range);
      rte.exec('foreColor', color);
    },
  });
}
