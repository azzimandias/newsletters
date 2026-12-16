const families = ['Roboto', 'Open Sans', 'Montserrat', 'Inter'];

function stylesheet(names) {
  const query = names.map(name => {
    const weights = name === 'Open Sans' ? '300..800' : '100..900';
    return `family=${name.replaceAll(' ', '+')}:ital,wght@0,${weights};1,${weights}`;
  });
  return `https://fonts.googleapis.com/css2?${query.join('&')}&display=swap`;
}

export const editorFontsUrl = stylesheet(families);

export function addEmailFonts(editor) {
  const font = editor.StyleManager.getProperty('typography', 'font-family');
  for (const label of families) font.addOption({ label, id: `${label}, Arial, sans-serif` });
}

export function withoutFontLink(html) {
  return html.replace(/^<link data-email-fonts="true"[^>]*>\s*/i, '');
}

export function withFontLink(html) {
  const content = withoutFontLink(html);
  const used = families.filter(name => new RegExp(`font-family:\\s*["']?${name}(?=["',;}]|$)`, 'i').test(content));
  if (!used.length) return content;
  const url = stylesheet(used).replaceAll('&', '&amp;');
  return `<link data-email-fonts="true" rel="stylesheet" href="${url}">\n${content}`;
}
