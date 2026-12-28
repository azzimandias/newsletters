// Align inline images to the top of the line to avoid a gap below the baseline
// while keeping horizontal alignment under the parent block's control.
export function emailImage({ style, ...options }) {
  return {
    type: 'image',
    ...options,
    style: { 'max-width': '100%', height: 'auto', 'vertical-align': 'top', ...style },
  };
}

// Keep numeric dimensions for Outlook. A mobile client may shrink the width
// independently, so the displayed height must follow the image's aspect ratio.
export function fitEmailImages(doc) {
  const banners = new Set();
  for (const image of doc.images) {
    if (image.style.maxWidth !== '100%' && image.style.width !== '100%') continue;
    image.style.setProperty('height', 'auto', 'important');
    image.setAttribute('style', image.style.cssText);
    const table = image.closest('table');
    const width = image.getAttribute('width');
    if (table && image.style.display === 'block' && /^[1-9]\d*$/.test(width) &&
        width === table.getAttribute('width')) banners.add(table);
  }

  // Only adapt single-column banner tables and their same-width footer.
  for (const banner of banners) {
    const width = banner.getAttribute('width');
    for (const table of [banner, ...banner.querySelectorAll('table')]) {
      if (table.getAttribute('width') !== width || !table.rows.length ||
          [...table.rows].some(row => row.cells.length !== 1)) continue;
      table.style.maxWidth = '100%';
      table.style.tableLayout = 'fixed';
      table.style.overflowWrap = 'anywhere';
      for (const row of table.rows) {
        const cell = row.cells[0];
        if (cell.getAttribute('width') === width) cell.style.width = '100%';
      }
    }
  }
}
