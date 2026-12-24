// Align inline images to the top of the line to avoid a gap below the baseline
// while keeping horizontal alignment under the parent block's control.
export function emailImage({ style, ...options }) {
  return {
    type: 'image',
    ...options,
    style: { 'max-width': '100%', 'vertical-align': 'top', ...style },
  };
}
