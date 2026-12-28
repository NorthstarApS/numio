import { createPlot, defaultBox } from "./coords.js";
import { parabolaY, sampleCurve } from "./parabola.js";

const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
const images = new Map();

function loadImage(src) {
  if (images.has(src)) return images.get(src);
  const img = new Image();
  img.src = src;
  images.set(src, img);
  return img;
}

const ART = {
  orbital: { bg: "assets/orbital-bg.jpg", actor: "assets/repair-probe.png", goal: "assets/satellite.png" },
  hydro: { bg: "assets/hydro-bg.jpg" },
  bridge: { bg: "assets/bridge-bg.jpg" },
  cave: { bg: "assets/cave-bg.jpg", actor: "assets/research-capsule.png" },
};

const VIEWS = {
  orbital: { box: { xMin: -6, xMax: 6, yMin: -4, yMax: 4 }, shift: { x: 0.02, y: 0 } },
  hydro: { box: { xMin: -6.2, xMax: 6.2, yMin: -3.4, yMax: 3.2 }, shift: { x: -0.05, y: 0.12 } },
  bridge: { box: { xMin: -5.2, xMax: 5.2, yMin: -1.6, yMax: 3.2 }, shift: { x: 0, y: -0.12 } },
  cave: { box: { xMin: -6.2, xMax: 6.2, yMin: -2.6, yMax: 3.2 }, shift: { x: -0.07, y: 0.1 } },
};

function ready(img) {
  return img && img.complete && img.naturalWidth > 0;
}

function missionOf(round) {
  return round.public.mission || round.public.scenario || "orbital";
}

export function missionView(round) {
  return VIEWS[missionOf(round)] || VIEWS.orbital;
}

export function sceneBox(round, params) {
  const view = missionView(round);
  const box = { ...view.box };
  const xs = [round.public.launch?.x ?? -5, round.public.target?.x ?? 4, ...(round.public.checkpoints || []).map((point) => point.x)];
  const ys = [0, ...(round.public.checkpoints || []).map((point) => point.y)];
  const launchX = round.public.launch?.x ?? -5;
  const endX = round.public.target?.x ?? 4;
  for (const point of sampleCurve(params || { a: 0.15, h: 0, k: 0 }, launchX, endX, 24)) ys.push(point.y);
  box.xMin = Math.min(box.xMin, ...xs) - 0.6;
  box.xMax = Math.max(box.xMax, ...xs) + 0.6;
  box.yMin = Math.min(box.yMin, ...ys) - 0.8;
  box.yMax = Math.max(box.yMax, ...ys) + 0.8;
  return box;
}

export function plotFor(canvas, round, params) {
  const view = missionView(round);
  return createPlot(canvas.clientWidth || 960, canvas.clientHeight || 540, sceneBox(round, params), 28, view.shift);
}

function drawCover(ctx, img, W, H) {
  if (!ready(img)) {
    ctx.fillStyle = "#070616";
    ctx.fillRect(0, 0, W, H);
    return;
  }
  const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

function drawAxes(ctx, plot) {
  const { X, Y, box } = plot;
  ctx.save();
  ctx.strokeStyle = "rgba(165, 180, 252, 0.22)";
  ctx.lineWidth = 1;
  for (let x = Math.ceil(box.xMin); x <= Math.floor(box.xMax); x += 1) {
    ctx.beginPath();
    ctx.moveTo(X(x), Y(box.yMin));
    ctx.lineTo(X(x), Y(box.yMax));
    ctx.stroke();
  }
  for (let y = Math.ceil(box.yMin); y <= Math.floor(box.yMax); y += 1) {
    ctx.beginPath();
    ctx.moveTo(X(box.xMin), Y(y));
    ctx.lineTo(X(box.xMax), Y(y));
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(224, 231, 255, 0.92)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(X(box.xMin), Y(0));
  ctx.lineTo(X(box.xMax), Y(0));
  ctx.moveTo(X(0), Y(box.yMin));
  ctx.lineTo(X(0), Y(box.yMax));
  ctx.stroke();
  ctx.fillStyle = "#E0E7FF";
  ctx.font = "700 12px Oxanium, Plus Jakarta Sans, sans-serif";
  ctx.textAlign = "center";
  for (let x = Math.ceil(box.xMin); x <= Math.floor(box.xMax); x += 1) {
    if (x === 0) continue;
    ctx.fillText(String(x), X(x), Y(0) + 16);
  }
  ctx.textAlign = "right";
  for (let y = Math.ceil(box.yMin); y <= Math.floor(box.yMax); y += 1) {
    if (y === 0) continue;
    ctx.fillText(String(y), X(0) - 8, Y(y) + 4);
  }
  ctx.textAlign = "left";
  ctx.fillText("0", X(0) + 6, Y(0) + 16);
  ctx.fillText("x", X(box.xMax) - 12, Y(0) - 8);
  ctx.fillText("y", X(0) + 8, Y(box.yMax) + 12);
  ctx.restore();
}

function drawGate(ctx, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = lit ? "#67E8F9" : "rgba(103, 232, 249, 0.55)";
  ctx.lineWidth = 4;
  ctx.shadowColor = "#22D3EE";
  ctx.shadowBlur = lit ? 18 : 8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 28, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBasin(ctx, x, y, lit) {
  ctx.save();
  ctx.fillStyle = lit ? "rgba(34, 211, 238, 0.72)" : "rgba(14, 116, 144, 0.62)";
  ctx.strokeStyle = lit ? "#67E8F9" : "#A5B4FC";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 42, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#44403C";
  ctx.fillRect(x - 46, y + 8, 10, 18);
  ctx.fillRect(x + 36, y + 8, 10, 18);
  ctx.restore();
}

function drawFoundation(ctx, plot, point, lit) {
  const x = plot.X(point.x);
  const y = plot.Y(point.y);
  const ground = plot.Y(plot.box.yMin);
  ctx.fillStyle = "#57534E";
  ctx.fillRect(x - 18, y, 36, Math.max(18, ground - y));
  ctx.fillStyle = lit ? "#D6D3D1" : "#A8A29E";
  ctx.fillRect(x - 22, y - 10, 44, 16);
  ctx.fillStyle = lit ? "#C4B5FD" : "#A78BFA";
  ctx.fillRect(x - 22, y - 14, 44, 6);
}

function drawCrystal(ctx, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = lit ? "#67E8F9" : "#A78BFA";
  ctx.shadowColor = lit ? "#22D3EE" : "#8B5CF6";
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 16);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPortal(ctx, x, y, lit) {
  ctx.save();
  ctx.strokeStyle = lit ? "#67E8F9" : "#22D3EE";
  ctx.lineWidth = 5;
  ctx.shadowColor = "#22D3EE";
  ctx.shadowBlur = lit ? 22 : 10;
  ctx.beginPath();
  ctx.ellipse(x, y, 18, 30, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCheckpoints(ctx, plot, round, litIds) {
  const mission = missionOf(round);
  for (const point of round.public.checkpoints || []) {
    const x = plot.X(point.x);
    const y = plot.Y(point.y);
    const lit = litIds?.has(point.id);
    if (mission === "hydro" && point.id === "basin") drawBasin(ctx, x, y, lit);
    else if (mission === "bridge" && (point.id === "left" || point.id === "right" || point.id === "arch")) drawFoundation(ctx, plot, point, lit);
    else if (mission === "bridge") {
      ctx.fillStyle = lit ? "#FDE68A" : "#C4B5FD";
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (mission === "cave" && point.id === "exit") drawPortal(ctx, x, y, lit);
    else if (mission === "cave") drawCrystal(ctx, x, y, lit);
    else drawGate(ctx, x, y, lit);
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 11px Oxanium, sans-serif";
    ctx.fillText(`(${point.x}; ${String(Math.round(point.y * 10) / 10).replace(".", ",")})`, x + 18, y - 28);
  }
}

function drawCurve(ctx, plot, params, x0, x1, color, width = 4, dash = []) {
  const samples = sampleCurve(params, x0, x1, 80);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.lineCap = "round";
  ctx.beginPath();
  samples.forEach((point, index) => {
    const px = plot.X(point.x);
    const py = plot.Y(point.y);
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();
}

function drawSprite(ctx, img, x, y, w, h, angle = 0) {
  if (!ready(img)) return false;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}

function drawWater(ctx, plot, params, progress, endX) {
  const launch = -5;
  const end = launch + (endX - launch) * progress;
  const samples = sampleCurve(params, launch, end, 48);
  ctx.save();
  ctx.strokeStyle = "rgba(34, 211, 238, 0.9)";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  samples.forEach((point, index) => {
    const px = plot.X(point.x);
    const py = plot.Y(point.y);
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
  ctx.lineWidth = 3;
  ctx.stroke();
  const last = samples[samples.length - 1];
  if (last) {
    ctx.fillStyle = "rgba(103, 232, 249, 0.9)";
    for (let i = 0; i < 7; i += 1) {
      ctx.beginPath();
      ctx.arc(plot.X(last.x) + (i - 3) * 4, plot.Y(last.y) + 8 + (i % 3) * 3, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPump(ctx, plot, launch) {
  const x = plot.X(launch.x);
  const y = plot.Y(launch.y);
  ctx.fillStyle = "#44403C";
  ctx.fillRect(x - 22, y - 10, 32, 26);
  ctx.fillStyle = "#22D3EE";
  ctx.fillRect(x + 6, y - 5, 18, 10);
  ctx.fillStyle = "#A8A29E";
  ctx.fillRect(x - 18, y + 14, 24, 10);
}

export function drawCurveScene(canvas, round, options = {}) {
  const ctx = canvas.getContext("2d");
  const W = canvas.clientWidth || 960;
  const H = canvas.clientHeight || 540;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const mission = missionOf(round);
  const art = ART[mission] || ART.orbital;
  drawCover(ctx, loadImage(art.bg), W, H);
  ctx.fillStyle = "rgba(5, 6, 22, 0.28)";
  ctx.fillRect(0, 0, W, H);

  const params = options.params || round.public.start || { a: 0.15, h: 0, k: 0 };
  const plot = plotFor(canvas, round, params);
  drawAxes(ctx, plot);

  const progress = options.progress ?? 0;
  const launchX = round.public.launch?.x ?? -5;
  const endX = round.public.target?.x ?? 4;
  const preview = options.preview !== false && (round.public.level || 1) < 6;

  if (preview) {
    drawCurve(ctx, plot, params, launchX, endX, "rgba(196, 181, 253, 0.7)", 3, [8, 8]);
  }
  if (progress > 0) {
    const color = options.correct ? "#34D399" : "#FB7185";
    drawCurve(ctx, plot, params, launchX, launchX + (endX - launchX) * progress, color, 5);
  }

  const lit = new Set();
  if (progress >= 1 && options.correct) {
    for (const point of round.public.checkpoints || []) lit.add(point.id);
  }
  drawCheckpoints(ctx, plot, round, lit);

  if ((round.public.showVertex || options.showVertex) && preview) {
    const vx = plot.X(params.h);
    const vy = plot.Y(params.k);
    ctx.fillStyle = "#FDE68A";
    ctx.beginPath();
    ctx.arc(vx, vy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 12px Oxanium, sans-serif";
    ctx.fillText(`T(${params.h}; ${params.k})`, vx + 10, vy - 10);
  }

  const x = launchX + (endX - launchX) * progress;
  const y = parabolaY(x, params.a, params.h, params.k);
  const y2 = parabolaY(Math.min(endX, x + 0.15), params.a, params.h, params.k);
  const angle = Math.atan2(plot.Y(y2) - plot.Y(y), plot.X(x + 0.15) - plot.X(x));

  if (mission === "hydro") {
    drawPump(ctx, plot, round.public.launch || { x: launchX, y });
    drawWater(ctx, plot, params, Math.max(progress, preview ? 0.12 : 0), endX);
    if (progress >= 1 && options.correct) {
      const basin = round.public.target;
      ctx.fillStyle = "rgba(34, 211, 238, 0.8)";
      ctx.beginPath();
      ctx.ellipse(plot.X(basin.x), plot.Y(basin.y) + 12, 30, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mission === "bridge") {
    const built = progress > 0 ? progress : preview ? 0.18 : 0;
    if (built > 0) {
      drawCurve(ctx, plot, params, launchX, launchX + (endX - launchX) * built, progress > 0 ? (options.correct ? "#C4B5FD" : "#FB7185") : "rgba(196,181,253,0.55)", 12);
    }
  } else if (mission === "orbital") {
    const target = round.public.target;
    if (target?.id === "satellite") {
      drawSprite(ctx, loadImage(art.goal), plot.X(target.x), plot.Y(target.y), 120, 62);
    }
    drawSprite(ctx, loadImage(art.actor), plot.X(x), plot.Y(y), 78, 58, angle);
  } else {
    drawSprite(ctx, loadImage(art.actor), plot.X(x), plot.Y(y), 74, 54, angle);
  }

  if (options.burst) {
    ctx.fillStyle = options.correct ? "rgba(52, 211, 153, 0.9)" : "rgba(251, 113, 133, 0.9)";
    for (let i = 0; i < 16; i += 1) {
      const a = (Math.PI * 2 * i) / 16;
      ctx.beginPath();
      ctx.arc(plot.X(endX) + Math.cos(a) * 28, plot.Y(round.public.target.y) + Math.sin(a) * 28, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return plot;
}

export function playCurveFlight(canvas, round, params, correct, onDone) {
  const duration = reduceMotion() ? 0 : 1600;
  const start = performance.now();
  let frame = 0;
  const tick = (now) => {
    const progress = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
    drawCurveScene(canvas, round, { params, progress, correct, preview: true, burst: progress >= 1 });
    if (progress < 1) frame = requestAnimationFrame(tick);
    else onDone?.();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

export function idleCurveScene(canvas, round, params) {
  const preview = (round.public.level || round.level || 1) < 6;
  drawCurveScene(canvas, round, { params: params || round.public.start, progress: 0, preview });
  const mission = missionOf(round);
  const art = ART[mission] || ART.orbital;
  for (const src of [art.bg, art.actor, art.goal].filter(Boolean)) {
    const img = loadImage(src);
    if (!ready(img)) img.onload = () => drawCurveScene(canvas, round, { params: params || round.public.start, progress: 0, preview });
  }
}

export function playIntro(canvas, round, onDone) {
  const duration = reduceMotion() ? 0 : 9000;
  const start = performance.now();
  let frame = 0;
  const startParams = round.public.start || { a: 0.1, h: 0, k: 0 };
  const wrong = { a: -(startParams.a || 0.2), h: 0, k: 0 };
  const tick = (now) => {
    const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
    if (t < 0.45) drawCurveScene(canvas, round, { params: startParams, progress: 0, preview: true });
    else {
      const p = (t - 0.45) / 0.55;
      drawCurveScene(canvas, round, { params: wrong, progress: p, correct: false, preview: true, burst: p >= 1 });
    }
    if (t < 1) frame = requestAnimationFrame(tick);
    else onDone?.();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

export function launchY(round, params) {
  return parabolaY(round.public.launch.x, params.a, params.h, params.k);
}

export { defaultBox };
