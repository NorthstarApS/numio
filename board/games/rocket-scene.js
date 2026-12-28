const images = new Map();

function reduceMotion() {
  return Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

function loadImage(src) {
  if (typeof Image === "undefined") return null;
  if (images.has(src)) return images.get(src);
  const img = new Image();
  img.src = src;
  images.set(src, img);
  return img;
}

function ready(img) {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

function fitCanvas(canvas) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const cssW = canvas.clientWidth || canvas.width || 960;
  const cssH = canvas.clientHeight || canvas.height || 540;
  const width = Math.max(1, Math.round(cssW * dpr));
  const height = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, W: cssW, H: cssH };
}

function laneGeom(W, H) {
  const top = H * 0.12;
  const bottom = H * 0.86;
  const left = W * 0.12;
  const right = W * 0.88;
  const width = (right - left) / 3;
  return { top, bottom, left, right, width, midY: bottom - 28 };
}

function laneX(geom, lane) {
  return geom.left + geom.width * (lane + 0.5);
}

function drawCover(ctx, img, W, H) {
  const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

function drawStars(ctx, W, H, elapsed, reduced) {
  const count = reduced ? 28 : 70;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const x = ((i * 97) % 1000) / 1000 * W;
    const drift = reduced ? 0 : ((elapsed / 40) + i * 13) % H;
    const y = ((i * 53) % 1000) / 1000 * H + drift * 0.15;
    const r = i % 7 === 0 ? 1.6 : 0.9;
    ctx.fillStyle = i % 5 === 0 ? "rgba(196, 181, 253, 0.9)" : "rgba(226, 232, 240, 0.75)";
    ctx.beginPath();
    ctx.arc(x, y % H, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLanes(ctx, geom, activeLane) {
  for (let lane = 0; lane < 3; lane += 1) {
    const x = geom.left + geom.width * lane;
    const active = lane === activeLane;
    ctx.fillStyle = active ? "rgba(99, 102, 241, 0.22)" : "rgba(15, 23, 42, 0.38)";
    ctx.fillRect(x + 6, geom.top, geom.width - 12, geom.bottom - geom.top);
    ctx.strokeStyle = active ? "rgba(165, 180, 252, 0.9)" : "rgba(129, 140, 248, 0.35)";
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.strokeRect(x + 6, geom.top, geom.width - 12, geom.bottom - geom.top);
    ctx.strokeStyle = "rgba(196, 181, 253, 0.18)";
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.moveTo(x + geom.width / 2, geom.top + 8);
    ctx.lineTo(x + geom.width / 2, geom.bottom - 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(geom.left, geom.bottom);
  ctx.lineTo(geom.right, geom.bottom);
  ctx.stroke();
}

function drawFlame(ctx, x, y, t, reduced) {
  const flicker = reduced ? 10 : 10 + Math.sin(t / 40) * 5;
  const grad = ctx.createLinearGradient(x, y, x, y + 28 + flicker);
  grad.addColorStop(0, "#FDE68A");
  grad.addColorStop(0.45, "#FB923C");
  grad.addColorStop(1, "rgba(239, 68, 68, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 7, y);
  ctx.quadraticCurveTo(x, y + 26 + flicker, x + 7, y);
  ctx.closePath();
  ctx.fill();
}

function drawVectorRocket(ctx, x, y, t, reduced, flash) {
  ctx.save();
  ctx.translate(x, y);
  drawFlame(ctx, 0, 18, t, reduced);
  ctx.fillStyle = flash === "hit" ? "#FB7185" : flash === "collect" ? "#34D399" : "#E0E7FF";
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(12, 10);
  ctx.lineTo(6, 16);
  ctx.lineTo(-6, 16);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#312E81";
  ctx.beginPath();
  ctx.ellipse(0, -6, 5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#818CF8";
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.lineTo(-20, 18);
  ctx.lineTo(-8, 14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, 8);
  ctx.lineTo(20, 18);
  ctx.lineTo(8, 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRocket(ctx, x, y, t, reduced, flash, sprite) {
  if (ready(sprite)) {
    ctx.save();
    ctx.translate(x, y);
    drawFlame(ctx, 0, sprite.naturalHeight ? 22 : 18, t, reduced);
    ctx.drawImage(sprite, -78, -92, 156, 156);
    ctx.restore();
    return;
  }
  drawVectorRocket(ctx, x, y, t, reduced, flash);
}

function drawObject(ctx, x, y, value, correctHint) {
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
  glow.addColorStop(0, "rgba(253, 224, 71, 0.95)");
  glow.addColorStop(1, "rgba(79, 70, 229, 0.15)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1E1B4B";
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = correctHint ? "rgba(52, 211, 153, 0.0)" : "rgba(165, 180, 252, 0.85)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#F8FAFC";
  ctx.font = "800 16px Oxanium, Plus Jakarta Sans, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), 0, 1);
  ctx.restore();
}

function drawHud(ctx, W, state, labels = {}) {
  ctx.save();
  ctx.fillStyle = "rgba(8, 10, 28, 0.55)";
  ctx.fillRect(16, 12, W - 32, 44);
  ctx.fillStyle = "#E0E7FF";
  ctx.font = "700 16px Oxanium, Plus Jakarta Sans, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${labels.score || "Score"} ${state.score || 0}`, 28, 34);
  ctx.textAlign = "center";
  ctx.fillText(`${labels.combo || "Combo"} ${state.combo || 0}`, W / 2, 34);
  ctx.textAlign = "right";
  const energy = Math.max(0, state.energy || 0);
  let pips = "";
  for (let i = 0; i < 3; i += 1) pips += i < energy ? "◆" : "◇";
  ctx.fillStyle = state.practice ? "#67E8F9" : "#FDE68A";
  ctx.fillText(state.practice ? `${labels.practice || "Practice"}  ${pips}` : `${labels.energy || "Energy"} ${pips}`, W - 28, 34);
  ctx.restore();
}

function drawParticles(ctx, geom, state, reduced) {
  if (reduced) return;
  const x = laneX(geom, state.lane || 0);
  const y = geom.midY;
  if (state.collectMs > 0) {
    ctx.fillStyle = "rgba(52, 211, 153, 0.9)";
    for (let i = 0; i < 10; i += 1) {
      const a = (Math.PI * 2 * i) / 10;
      const r = 18 + (220 - state.collectMs) * 0.08;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.hitMs > 0) {
    ctx.fillStyle = "rgba(251, 113, 133, 0.9)";
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI * 2 * i) / 8 + 0.2;
      ctx.fillRect(x + Math.cos(a) * 22, y + Math.sin(a) * 16, 3, 3);
    }
  }
}

export function drawRocketScene(canvas, state, options = {}) {
  if (!canvas || !state) return;
  const { ctx, W, H } = fitCanvas(canvas);
  const geom = laneGeom(W, H);
  const reduced = options.reducedMotion ?? reduceMotion();
  const bg = loadImage("assets/rocket-rush-bg.jpg");
  const sprite = loadImage("assets/rocket.png");

  if (ready(bg)) drawCover(ctx, bg, W, H);
  else {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#070616");
    sky.addColorStop(0.55, "#1E1B4B");
    sky.addColorStop(1, "#0F172A");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
  }

  drawStars(ctx, W, H, state.elapsed || 0, reduced);
  drawLanes(ctx, geom, state.lane || 0);

  for (const object of state.objects || []) {
    const x = laneX(geom, object.lane);
    const y = geom.top + Math.max(0, Math.min(1.05, object.y)) * (geom.bottom - geom.top);
    drawObject(ctx, x, y, object.value, false);
  }

  const flash = state.hitMs > 0 ? "hit" : state.collectMs > 0 ? "collect" : "";
  drawRocket(ctx, laneX(geom, state.lane || 0), geom.midY, state.elapsed || 0, reduced, flash, sprite);
  drawParticles(ctx, geom, state, reduced);
  drawHud(ctx, W, state, options.labels || {});

  if (state.finished) {
    ctx.fillStyle = "rgba(7, 6, 22, 0.45)";
    ctx.fillRect(0, H * 0.42, W, 64);
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "800 28px Oxanium, Plus Jakarta Sans, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${options.labels?.over || "Flight over"}  ${state.score || 0}`, W / 2, H * 0.42 + 38);
  }
}

export function startRocketLoop(canvas, getState, onFrame, options = {}) {
  let last = 0;
  let frame = 0;
  let stopped = false;
  const tick = (now) => {
    if (stopped) return;
    if (!last) last = now;
    const dt = Math.min(32, Math.max(0, now - last));
    last = now;
    const state = typeof getState === "function" ? getState() : null;
    onFrame?.(dt, state);
    const next = typeof getState === "function" ? getState() : state;
    if (canvas && next) drawRocketScene(canvas, next, options);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
  };
}
