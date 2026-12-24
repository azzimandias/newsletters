const gradientPattern = /^linear-gradient\(\s*(\d{1,3})deg,\s*(#[\da-f]{6}),\s*(#[\da-f]{6})\s*\)$/i;

function backgroundImage(style) {
  // Imported HTML may specify an image in the background shorthand.
  return style?.['background-image'] || (/(?:url|gradient|image-set)\(/i.test(style?.background) ? 'image' : '');
}

function showGradient(panel, value) {
  const gradient = gradientPattern.exec(value);
  const hasImage = !!value && value !== 'none' && !gradient;
  const enabled = panel.querySelector('[name=enabled]');
  enabled.checked = !!gradient;
  enabled.disabled = hasImage;
  panel.querySelector('small').hidden = !hasImage;
  panel.querySelector('.gradient-options').hidden = !gradient;
  if (!gradient) return;

  const [, angle, start, end] = gradient;
  panel.querySelector('[name=start]').value = start;
  panel.querySelector('[name=end]').value = end;
  panel.querySelector('[name=angle]').value = angle;
  const direction = panel.querySelector('select');
  direction.value = angle;
  if (direction.selectedIndex < 0) direction.value = 'custom';
  panel.querySelector('.gradient-preview').style.backgroundImage = value;
}

function createPanel({ change }) {
  const panel = document.createElement('div');
  panel.className = 'email-gradient';
  panel.innerHTML = `
    <label><input type="checkbox" name="enabled"> Включить градиент</label>
    <small hidden>Сначала удалите существующее фоновое изображение.</small>
    <div class="gradient-options" hidden>
      <div class="gradient-preview"></div>
      <label>Начало<input type="color" name="start"></label>
      <label>Конец<input type="color" name="end"></label>
      <label>Направление
        <select name="direction">
          <option value="0">↑ Вверх</option>
          <option value="45">↗ Вправо вверх</option>
          <option value="90">→ Вправо</option>
          <option value="135">↘ Вправо вниз</option>
          <option value="180">↓ Вниз</option>
          <option value="225">↙ Влево вниз</option>
          <option value="270">← Влево</option>
          <option value="315">↖ Влево вверх</option>
          <option value="custom" disabled>Свой угол</option>
        </select>
      </label>
      <label>Угол, °<input type="number" name="angle" min="0" max="360" step="1"></label>
    </div>`;
  panel.addEventListener('change', event => change(event.target));
  return panel;
}

export function addEmailGradient(editor) {
  const styles = editor.StyleManager;
  styles.addType('email-gradient', {
    create(options) {
      const panel = createPanel(options);
      this.onTarget = target => showGradient(panel, backgroundImage(target?.getStyle()));
      editor.on('style:target', this.onTarget);
      return panel;
    },
    destroy() {
      editor.off('style:target', this.onTarget);
    },
    emit({ createdEl: panel, property, updateStyle }, input) {
      const style = styles.getSelected()?.getStyle();
      if (!style) return;
      if (input.name === 'enabled' && !input.checked) {
        property.clear();
        showGradient(panel, '');
        return;
      }

      const current = gradientPattern.exec(style['background-image']);
      const color = style['background-color'] || style.background;
      let start = panel.querySelector('[name=start]').value;
      let end = panel.querySelector('[name=end]').value;
      let angle = panel.querySelector('[name=angle]').valueAsNumber;
      if (input.name === 'enabled') {
        start = /^#[\da-f]{6}$/i.test(color) ? color : '#cbd9e8';
        end = start.toLowerCase() === '#ffffff' ? '#cbd9e8' : '#ffffff';
        angle = 180;
      }
      if (input.name === 'direction') angle = Number(input.value);
      if (!Number.isInteger(angle) || angle < 0 || angle > 360) {
        showGradient(panel, property.getValue());
        return;
      }
      const value = `linear-gradient(${angle}deg, ${start}, ${end})`;
      const next = { 'background-image': value };
      // Keep a separately chosen solid fallback when editing the gradient.
      if (!color || /^(none|transparent)$/i.test(color) || color === current?.[2]) next['background-color'] = start;
      updateStyle(next);
      showGradient(panel, value);
    },
    update({ createdEl, value }) {
      showGradient(createdEl, value || backgroundImage(styles.getSelected()?.getStyle()));
    },
  });
  // The newsletter preset rebuilds the style sectors during load.
  editor.onReady(() => styles.addProperty('decorations', {
    type: 'email-gradient', name: 'Градиент', property: 'background-image', full: true,
  }, { at: 1 }));
}
