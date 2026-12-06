import { align, getTextLayout, widget } from "@zos/ui";
import {
  GRID_START_X, GRID_START_Y, GRID_CELL_W, GRID_CELL_H, GRID_COL_GAP, GRID_ROW_GAP,
} from "zosLoader:./index.page.[pf].layout.js";

export function createGridCanvas(container) {
  return container.createWidget(widget.CANVAS, {
    x: GRID_START_X, y: GRID_START_Y,
    w: 2 * GRID_CELL_W + GRID_COL_GAP, h: 3 * GRID_CELL_H + 2 * GRID_ROW_GAP,
  });
}

export function drawHighlight(canvas, style) {
  const x = Math.round(style.x - GRID_START_X);
  const y = Math.round(style.y - GRID_START_Y);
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

export function createGridTextPainter(canvas, cache) {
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
    let x = style.x - GRID_START_X;
    if (style.align_h === align.CENTER_H) x += space / 2;
    else if (style.align_h === align.RIGHT) x += space;
    canvas.drawText({
      x: Math.round(x), y: Math.round(style.y - GRID_START_Y + (style.h - layout.height) / 2),
      text: layout.result === 1 ? layout.text : text,
      text_size: style.text_size, color: style.color,
    });
  };
}
