import { withFontLink } from './emailFonts.js';
import { fitEmailImages } from './emailImages.js';

function pixels(element, name) {
  const value = element.style[name] || element.getAttribute(name) || '';
  return /^\d+(px)?$/i.test(value) ? parseInt(value, 10) : 0;
}

function setWidth(element, width) {
  element.setAttribute('width', width);
  element.style.width = width + 'px';
}

function prepareImage(image, original) {
  if (!image.hasAttribute('alt')) image.alt = '';
  if (!image.hasAttribute('border')) image.setAttribute('border', '0');
  if (!image.style.verticalAlign) image.style.verticalAlign = 'top';

  const naturalWidth = original?.naturalWidth;
  const naturalHeight = original?.naturalHeight;
  const width = pixels(image, 'width') || (!image.style.width && !image.hasAttribute('width') && naturalWidth);
  const height = pixels(image, 'height');
  if (width) image.setAttribute('width', width);
  if (height) image.setAttribute('height', height);
  else if (width && naturalWidth && naturalHeight && !image.hasAttribute('height')) {
    image.setAttribute('height', Math.round(naturalHeight * width / naturalWidth));
  }
}

function emptyPlaceholder(cell) {
  return cell && !cell.innerHTML.trim()
    && [...cell.attributes].every(attr => ['style', 'valign', 'id'].includes(attr.name))
    && Array.from(cell.style).every(name => ['box-sizing', 'vertical-align'].includes(name)
      || (/^(margin|padding)(-top|-right|-bottom|-left)?$/.test(name) && /^0(px)?$/.test(cell.style[name])));
}

function removePresetSpacing(table) {
  if (table.style.padding === '5px') table.style.padding = '0';
  if (table.style.marginBottom === '10px' && table.style.marginLeft === 'auto') table.style.marginBottom = '0';
}

// Only split a single column of full-width slices. Inline icons, text and
// intentionally side-by-side columns must keep their original flow.
function stackSlices(table) {
  if (table.rows.length !== 1) return;
  const row = table.rows[0];
  const [cell, extra] = row.cells;
  if (!cell || row.cells.length > 2 || (extra && !emptyPlaceholder(extra))) return;
  if (cell.colSpan !== 1 || cell.rowSpan !== 1 || cell.tagName !== 'TD') return;
  const parts = [...cell.children];
  if (parts.length < 2 || parts[0].tagName !== 'IMG') return;
  if ([...cell.childNodes].some(node => node.nodeType !== 1 && node.textContent.trim())) return;
  const footer = parts.at(-1).tagName === 'TABLE' ? parts.at(-1) : null;
  const images = footer ? parts.slice(0, -1) : parts;
  const width = pixels(images[0], 'width');
  const columnWidth = pixels(cell, 'width') || pixels(table, 'width');
  if (!width || !columnWidth || width < columnWidth) return;
  if (cell.style.padding && cell.style.padding !== '0px') return;
  if (images.some(img => img.tagName !== 'IMG' ||
      ((img.style.width || img.hasAttribute('width')) && pixels(img, 'width') !== width))) return;
  if (footer && pixels(footer, 'width') !== width) return;

  extra?.remove();
  removePresetSpacing(table);
  setWidth(table, width);
  if (pixels(table, 'height') === 150) {
    table.removeAttribute('height');
    table.style.removeProperty('height');
  }
  if (footer) removePresetSpacing(footer);
  parts.forEach((part, index) => {
    const target = index ? table.insertRow().insertCell() : cell;
    setWidth(target, width);
    target.setAttribute('valign', 'top');
    target.style.padding = '0';
    if (part !== footer) {
      if (!part.alt) {
        target.style.fontSize = '0';
        target.style.lineHeight = '0';
      }
      setWidth(part, width);
      part.style.display = 'block';
      part.style.maxWidth = '100%';
    }
    if (index) target.append(part);
  });
}

function prepareTable(table) {
  const { style } = table;
  for (const attr of ['border', 'cellpadding', 'cellspacing']) {
    if (!table.hasAttribute(attr)) table.setAttribute(attr, '0');
  }
  if (!table.hasAttribute('align') && style.marginLeft === 'auto' && style.marginRight === 'auto') {
    table.setAttribute('align', 'center');
  }
  if (!style.borderCollapse && !style.borderSpacing && (!style.padding || style.padding === '0px')
      && table.getAttribute('cellspacing') === '0') style.borderCollapse = 'collapse';
  // Word uses the cell for height, padding and the solid gradient fallback.
  if (table.rows.length !== 1 || table.rows[0].cells.length !== 1) return;
  const cell = table.rows[0].cells[0];
  const height = pixels(table, 'height');
  if (height && !cell.hasAttribute('height') && !cell.style.height) cell.setAttribute('height', height);
  if (style.backgroundImage.startsWith('linear-gradient(') && !cell.style.backgroundImage
      && !cell.style.backgroundColor && !cell.hasAttribute('bgcolor')) {
    const color = table.getAttribute('bgcolor') || style.backgroundColor;
    if (color) {
      cell.setAttribute('bgcolor', color);
      cell.style.backgroundImage = style.backgroundImage;
    }
  }
  const block = cell.firstElementChild;
  if (cell.childNodes.length === 1 && block?.tagName === 'DIV' && block.style.padding
      && !block.style.background && !block.style.border && cell.style.padding === '0px') {
    cell.style.padding = block.style.padding;
    block.style.removeProperty('padding');
  }
}

export function outlookHtml(html, canvasImages = []) {
  // Parse off-canvas so exporting doesn't fetch images or modify editor_data.
  const doc = document.implementation.createHTMLDocument('');
  doc.documentElement.innerHTML = html;
  const originals = new Map(Array.from(canvasImages, img => [img.getAttribute('src'), img]));
  for (const image of doc.images) prepareImage(image, originals.get(image.getAttribute('src')));
  const tables = [...doc.querySelectorAll('table')];
  tables.forEach(stackSlices);
  tables.forEach(prepareTable);
  fitEmailImages(doc);
  const result = doc.head.childNodes.length ? doc.documentElement.outerHTML : doc.body.outerHTML;
  // outerHTML omits the slash. Leave comments, styles and quoted attributes intact.
  return result.replace(/<!--[\s\S]*?-->|<style\b[^>]*>[\s\S]*?<\/style>|<([a-z][\w:-]*)(?:[^">]|"[^"]*")*>/gi,
    (tag, name) => name === 'img' ? tag.slice(0, -1) + ' />' : tag);
}

export function exportEmailHtml(editor) {
  let html;
  try { html = editor.runCommand('gjs-get-inlined-html'); }
  catch { html = `<style>${editor.getCss()}</style>${editor.getHtml()}`; }
  return withFontLink(outlookHtml(html || editor.getHtml(), editor.Canvas.getDocument()?.images));
}
