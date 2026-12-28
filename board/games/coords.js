/** Equal-scale math ↔ screen transform. y grows upward in math space. */
export function createPlot(width, height, box, pad = 36, shift = { x: 0, y: 0 }) {
  const innerW = Math.max(40, width - pad * 2);
  const innerH = Math.max(40, height - pad * 2);
  const spanX = box.xMax - box.xMin;
  const spanY = box.yMax - box.yMin;
  const scale = Math.min(innerW / spanX, innerH / spanY);
  const plotW = spanX * scale;
  const plotH = spanY * scale;
  const left = (width - plotW) / 2 + (shift.x || 0) * width;
  const top = (height - plotH) / 2 + (shift.y || 0) * height;
  return {
    scale,
    left,
    top,
    plotW,
    plotH,
    box,
    X(x) { return left + (x - box.xMin) * scale; },
    Y(y) { return top + (box.yMax - y) * scale; },
    invX(px) { return box.xMin + (px - left) / scale; },
    invY(py) { return box.yMax - (py - top) / scale; },
  };
}

export function defaultBox() {
  return { xMin: -6, xMax: 6, yMin: -5, yMax: 5 };
}
