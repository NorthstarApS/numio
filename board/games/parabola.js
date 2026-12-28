/** Pure parabola math. y grows upward in math space. */
export function parabolaY(x, a, h, k) {
  const dx = x - h;
  return a * dx * dx + k;
}

export function formatCoeff(n, locale = "da") {
  const rounded = Math.round(n * 100) / 100;
  const text = String(rounded);
  if (locale === "en") return text;
  return text.replace(".", ",");
}

export function formatEquation(params, locale = "da") {
  const a = params.a;
  const h = params.h;
  const k = params.k;
  const fa = formatCoeff(a, locale);
  const fh = formatCoeff(Math.abs(h), locale);
  const fk = formatCoeff(Math.abs(k), locale);
  let body;
  if (h === 0) body = a === 1 ? "x²" : a === -1 ? "−x²" : `${fa}x²`;
  else {
    const shift = h > 0 ? `(x − ${fh})²` : `(x + ${fh})²`;
    body = a === 1 ? shift : a === -1 ? `−${shift}` : `${fa}${shift}`;
  }
  if (k === 0) return `y = ${body}`;
  return `y = ${body} ${k > 0 ? "+" : "−"} ${fk}`;
}

export function hitsTarget(params, target, tolerance = 0.35) {
  const y = parabolaY(target.x, params.a, params.h, params.k);
  return Math.abs(y - target.y) <= tolerance;
}

export function sampleCurve(params, x0, x1, steps = 48) {
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = x0 + ((x1 - x0) * i) / steps;
    points.push({ x, y: parabolaY(x, params.a, params.h, params.k) });
  }
  return points;
}
