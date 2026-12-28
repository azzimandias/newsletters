import { expect, it } from 'vitest';
import grapesjs from 'grapesjs';
import newsletter from 'grapesjs-preset-newsletter';
import { exportEmailHtml, outlookHtml } from '../src/emailHtml';
import { templatePreviewHtml } from '../src/templatePreview';

const urls = ['a', 'b'].map(key => 'https://example.org/api/mailings/public/image/' + key.repeat(64));
const preset = 'box-sizing:border-box; margin:0 auto 10px auto; padding:5px 5px 5px 5px;';
const postcard = `<body style="margin:0">
  <table width="600" height="150" style="${preset}width:600px;height:150px"><tr>
    <td width="600" style="padding:0; width:600px; vertical-align:top">
      <img src="${urls[0]}" width="650" height="520" style="width:650px;height:520px" alt="Открытка">
      <img src="${urls[1]}" style="color:black;vertical-align:top">
      <table width="650" height="190" bgcolor="#cbd9e8" style="${preset}width:650px;height:190px;background-image:linear-gradient(180deg, #cbd9e8, #ffffff);background-color:#cbd9e8">
        <tr><td style="padding:0;vertical-align:top"><div style="padding:10px">Привет, {{first_name}}</div></td></tr>
      </table>
    </td><td style="box-sizing:border-box;padding:0;margin:0;vertical-align:top" valign="top"></td>
  </tr></table></body>`;

function parse(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

it('shows the inactive unsubscribe sample below a template without changing its layout or links', () => {
  const html = '<html><head><style>body{margin:0}</style></head><body style="color:red"><table><tr><td><a href="mailto:test@example.org">Почта</a></td></tr></table></body></html>';
  const doc = parse(templatePreviewHtml(html));
  expect(doc.head.querySelector('style').textContent).toBe('body{margin:0}');
  expect(doc.body.style.color).toBe('red');
  expect(doc.links).toHaveLength(1);
  expect(doc.links[0].href).toBe('mailto:test@example.org');
  const footer = doc.body.lastElementChild;
  expect(footer.previousElementSibling.tagName).toBe('TABLE');
  expect(footer.style.textAlign).toBe('center');
  expect(footer.textContent.trim()).toBe('Отписаться от рассылок этой компании');
  expect(footer.firstElementChild.style.fontSize).toBe('12px');
  expect(footer.firstElementChild.style.color).toBe('rgb(112, 112, 112)');
  expect(footer.firstElementChild.style.textDecoration).toBe('underline');
  expect(templatePreviewHtml('')).toBe('');
});

it('exports an oversized column as centered, flush Outlook rows and keeps the editor project intact', () => {
  const editor = grapesjs.init({ headless: true, storageManager: false, plugins: [newsletter] });
  try {
    editor.setComponents(postcard);
    const before = editor.getHtml();
    const html = exportEmailHtml(editor);
    expect(html.match(/<img [^>]* \/>/g)).toHaveLength(2);
    expect(editor.getHtml()).toBe(before);
    const doc = parse(html);
    const [table, footer] = doc.querySelectorAll('table');
    for (const element of [table, footer]) {
      expect(element.width).toBe('650');
      expect(element.style.width).toBe('650px');
      expect(element.align).toBe('center');
      expect(element.cellPadding).toBe('0');
      expect(element.cellSpacing).toBe('0');
      expect(element.style.padding).toBe('0px');
      expect(element.style.marginBottom).toBe('0px');
    }
    expect(table.hasAttribute('height')).toBe(false);
    expect([...table.rows].map(row => row.cells.length)).toEqual([1, 1, 1]);
    expect([...doc.images].map(img => img.getAttribute('src'))).toEqual(urls);
    for (const [i, image] of [...doc.images].entries()) {
      expect(image.parentElement).toBe(table.rows[i].cells[0]);
      expect(image.style.display).toBe('block');
      expect(image.style.height).toBe('auto');
      expect(image.width).toBe(650);
      expect(image.getAttribute('alt')).toBe(i ? '' : 'Открытка');
    }
    expect(doc.images[0].height).toBe(520);
    expect(doc.images[1].hasAttribute('height')).toBe(false);
    const cell = footer.rows[0].cells[0];
    expect(cell.height).toBe('190');
    expect(cell.getAttribute('bgcolor')).toBe('#cbd9e8');
    expect(cell.style.backgroundImage).toContain('linear-gradient');
    expect(cell.style.padding).toBe('10px');
    expect(cell.textContent).toBe('Привет, {{first_name}}');
    expect(outlookHtml(html)).toBe(html);
  } finally {
    editor.destroy();
  }
});

it('fits previously exported banners in a narrow preview without stretching icons or changing columns', () => {
  const saved = `<table width="650" style="width:650px"><tr><td width="650" style="width:650px">
    <img width="650" height="520" style="display:block;width:650px;height:520px;max-width:100%" src="a.gif">
    <img width="650" height="610" style="display:block;width:650px;max-width:100%" src="b.png">
    <table width="650"><tr><td width="650"><table width="100%"><tr>
      <td width="50%"><img width="24" height="24" style="height:24px" src="icon.png"></td><td>Контакты</td>
    </tr></table></td></tr></table>
  </td></tr></table>`;
  for (const html of [templatePreviewHtml(saved), outlookHtml(saved)]) {
    const doc = parse(html);
    const [main, footer, columns] = doc.querySelectorAll('table');
    for (const table of [main, footer]) {
      expect(table.style.maxWidth).toBe('100%');
      expect(table.style.tableLayout).toBe('fixed');
      expect(table.rows[0].cells[0].style.width).toBe('100%');
    }
    expect(columns.style.tableLayout).toBe('');
    for (const image of [...doc.images].slice(0, 2)) {
      expect(image.style.height).toBe('auto');
      expect(image.style.getPropertyPriority('height')).toBe('important');
    }
    expect(doc.images[2].style.height).toBe('24px');
  }
});

it('closes only image tags once and keeps quoted values and comments intact', () => {
  const html = outlookHtml('<body><!-- <img> --><br><img alt="A > B" src="https://example.org/a/" /><img src="b"></body>');
  expect(html).toContain('<!-- <img> --><br>');
  expect(html.match(/ \/>/g)).toHaveLength(2);
  expect(parse(html).images[0].alt).toBe('A > B');
  expect(parse(html).images[0].src).toBe('https://example.org/a/');
  expect(outlookHtml(html)).toBe(html);
});

it('uses loaded image dimensions by URL without fetching files and retains explicit sizes', () => {
  const images = urls.map((url, i) => ({
    getAttribute: () => url, naturalWidth: 650, naturalHeight: i ? 630 : 500,
  }));
  const doc = parse(outlookHtml(postcard, images.reverse()));
  expect(doc.images[0].height).toBe(520);
  expect(doc.images[1].height).toBe(630);
});

it('preserves intentional columns, inline icons, links, fonts and custom spacing', () => {
  const doc = parse(outlookHtml(`<style>.note{color:red}</style><body style="margin:0">
    <table width="600" cellspacing="8" cellpadding="3" border="1" align="right">
      <tr><td><img width="650" src="a"><img width="650" src="b"></td><td width="20"></td></tr>
    </table>
    <table width="600"><tr><td><img width="24" src="a"><img width="24" src="b"></td></tr></table>
    <p class="note"><a href="https://example.org"><img style="vertical-align:middle" alt="Логотип" src="c"></a> Текст</p>
    </body>`));
  const [table, icons] = doc.querySelectorAll('table');
  expect(table.rows[0].cells.length).toBe(2);
  expect(table.cellSpacing).toBe('8');
  expect(table.cellPadding).toBe('3');
  expect(table.border).toBe('1');
  expect(table.align).toBe('right');
  expect(icons.rows.length).toBe(1);
  expect(doc.querySelector('style').textContent).toBe('.note{color:red}');
  expect(doc.querySelector('a img').style.verticalAlign).toBe('middle');
  expect(doc.querySelector('a img').alt).toBe('Логотип');
});
