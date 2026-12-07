import { align, getTextLayout } from "@zos/ui";

export function drawRoundedCell(canvas, style, bounds) {
  const x = Math.round(style.x - bounds.x);
  const y = Math.round(style.y - bounds.y);
  const right = Math.round(x + style.w) - 1;
  const bottom = Math.round(y + style.h) - 1;
  const { radius, color } = style;
  canvas.drawRect({ x1: x + radius, y1: y, x2: right - radius, y2: bottom, color });
  canvas.drawRect({ x1: x, y1: y + radius, x2: right, y2: bottom - radius, color });
  for (const cx of [x + radius, right - radius]) {
    for (const cy of [y + radius, bottom - radius]) {
      canvas.drawCircle({ center_x: cx, center_y: cy, radius, color });
    }
  }
}

export function createGridTextPainter(canvas, cache, bounds) {
  const previous = cache.canvasTextLayouts || {};
  const current = {};
  cache.canvasTextLayouts = current;
  return (style, text) => {
    // Keep only the last canvas grid's measurements, including its ellipsized text.
    const key = style.text_size + "/" + style.w + "/" + text;
    const layout = current[key] || previous[key] || getTextLayout(text, {
      text_size: style.text_size, text_width: style.w, wrapped: 1, rows_max: 1,
    });
    current[key] = layout;
    const space = style.w - layout.width;
    let x = style.x - bounds.x;
    if (style.align_h === align.CENTER_H) x += space / 2;
    else if (style.align_h === align.RIGHT) x += space;
    canvas.drawText({
      x: Math.round(x), y: Math.round(style.y - bounds.y + (style.h - layout.height) / 2),
      text: layout.result === 1 ? layout.text : text,
      text_size: style.text_size, color: style.color,
    });
  };
}
