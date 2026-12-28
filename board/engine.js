/* Geometri, videnskabelig regner og A4-PDF. Ren logik, uden lærred. */
/* SOLID:START */
const SOLID_SPEC = {
  cube: { name: "Würfel", keys: [["a", 4]] },
  box: { name: "Quader", keys: [["a", 6], ["b", 3], ["c", 4]] },
  pyr: { name: "Pyramide", keys: [["a", 5], ["b", 4], ["h", 6]] },
  cone: { name: "Kegel", keys: [["r", 3], ["h", 6]] },
  cyl: { name: "Zylinder", keys: [["r", 2.5], ["h", 5]] },
};

function solidEnsure(store, type) {
  const spec = SOLID_SPEC[type] || SOLID_SPEC.cube;
  const bag = store[type] || (store[type] = {});
  for (const [k, v] of spec.keys) if (!(bag[k] > 0)) bag[k] = v;
  return bag;
}

function clampLen(v) {
  if (typeof v === "string") v = v.replace(",", ".");
  const raw = Number(v);
  if (!(raw >= 0.1 && raw <= 30)) return null;
  return Math.round((raw + Number.EPSILON) * 10) / 10;
}

function stepLen(v, dir) {
  const n = Math.round((Number(v) + (dir > 0 ? 0.5 : -0.5)) * 10) / 10;
  return Math.max(0.5, Math.min(30, n));
}

function solidFacts(type, d) {
  const pi = Math.PI;
  if (type === "cube") return { V: d.a ** 3, O: 6 * d.a * d.a, fv: "a³", fo: "6·a²" };
  if (type === "box") {
    return {
      V: d.a * d.b * d.c,
      O: 2 * (d.a * d.b + d.a * d.c + d.b * d.c),
      fv: "a·b·c",
      fo: "2·(a·b + a·c + b·c)",
    };
  }
  if (type === "pyr") {
    const ha = Math.hypot(d.h, d.b / 2), hb = Math.hypot(d.h, d.a / 2);
    return { V: d.a * d.b * d.h / 3, O: d.a * d.b + d.a * ha + d.b * hb, fv: "⅓·a·b·h", fo: "a·b + a·ha + b·hb" };
  }
  if (type === "cone") {
    const s = Math.hypot(d.r, d.h);
    return { V: pi * d.r * d.r * d.h / 3, O: pi * d.r * (d.r + s), fv: "⅓·π·r²·h", fo: "π·r² + π·r·s" };
  }
  return { V: pi * d.r * d.r * d.h, O: 2 * pi * d.r * (d.r + d.h), fv: "π·r²·h", fo: "2·π·r² + 2·π·r·h" };
}

function fmtLen(v) {
  const r = Math.round(Number(v) * 100) / 100;
  return String(Object.is(r, -0) ? 0 : r).replace(".", ",");
}

function solidInfoText(type, d) {
  const f = solidFacts(type, d);
  const eq = (v) => (Math.abs(v - Math.round(v * 100) / 100) < 1e-9 ? " = " : " ≈ ");
  return "V = " + f.fv + eq(f.V) + fmtLen(f.V) + " cm³\nO = " + f.fo + eq(f.O) + fmtLen(f.O) + " cm²";
}

function solidMesh(type, d) {
  const V = [];
  const F = [];
  const labels = [];
  const handles = [];
  const add = (x, y, z) => { V.push([x, y, z]); return V.length - 1; };
  if (type === "cube" || type === "box") {
    const a = d.a, b = type === "cube" ? d.a : d.b, c = type === "cube" ? d.a : d.c;
    const p = [[0, 0, 0], [a, 0, 0], [a, 0, b], [0, 0, b], [0, c, 0], [a, c, 0], [a, c, b], [0, c, b]]
      .map((q) => add(q[0] - a / 2, q[1], q[2] - b / 2));
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) F.push(f.map((i) => p[i]));
    const A = (i) => V[p[i]];
    if (type === "cube") {
      labels.push({ a: A(3), b: A(2), t: "a = " + fmtLen(a) + " cm" });
      labels.push({ a: A(2), b: A(1), t: "a" });
      labels.push({ a: A(2), b: A(6), t: "a" });
      handles.push({ p: "a", at: A(6) });
    } else {
      labels.push({ a: A(3), b: A(2), t: "a = " + fmtLen(a) + " cm" });
      labels.push({ a: A(2), b: A(1), t: "b = " + fmtLen(b) + " cm" });
      labels.push({ a: A(2), b: A(6), t: "c = " + fmtLen(c) + " cm" });
      handles.push({ p: "a", at: A(3) }, { p: "b", at: A(1) }, { p: "c", at: A(7) });
    }
  } else if (type === "pyr") {
    const a = d.a, b = d.b, hh = d.h;
    const p = [[-a / 2, 0, -b / 2], [a / 2, 0, -b / 2], [a / 2, 0, b / 2], [-a / 2, 0, b / 2]].map((q) => add(q[0], q[1], q[2]));
    const s = add(0, hh, 0);
    F.push(p.slice());
    for (let i = 0; i < 4; i++) F.push([p[i], p[(i + 1) % 4], s]);
    labels.push({ a: V[p[3]], b: V[p[2]], t: "a = " + fmtLen(a) + " cm" });
    labels.push({ a: V[p[2]], b: V[p[1]], t: "b = " + fmtLen(b) + " cm" });
    labels.push({ a: [0, 0, 0], b: [0, hh, 0], t: "h = " + fmtLen(hh) + " cm", aux: true });
    handles.push({ p: "a", at: V[p[3]] }, { p: "b", at: V[p[1]] }, { p: "h", at: V[s] });
  } else {
    const r = d.r, hh = d.h, N = 28, bot = [];
    for (let i = 0; i < N; i++) {
      const w = i / N * Math.PI * 2;
      bot.push(add(r * Math.cos(w), 0, r * Math.sin(w)));
    }
    F.push(bot.slice());
    if (type === "cyl") {
      const top = [];
      for (let i = 0; i < N; i++) {
        const w = i / N * Math.PI * 2;
        top.push(add(r * Math.cos(w), hh, r * Math.sin(w)));
      }
      F.push(top.slice());
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        F.push([bot[i], bot[j], top[j], top[i]]);
      }
    } else {
      const s = add(0, hh, 0);
      for (let i = 0; i < N; i++) F.push([bot[i], bot[(i + 1) % N], s]);
    }
    labels.push({ a: [0, 0, 0], b: [r, 0, 0], t: "r = " + fmtLen(r) + " cm", aux: true });
    labels.push({ a: [0, 0, 0], b: [0, hh, 0], t: "h = " + fmtLen(hh) + " cm", aux: true });
    handles.push({ p: "r", at: [r, 0, 0] }, { p: "h", at: [0, hh, 0] });
  }
  let cx = 0, cy = 0, cz = 0;
  for (const q of V) { cx += q[0]; cy += q[1]; cz += q[2]; }
  const ctr = [cx / V.length, cy / V.length, cz / V.length];
  let R = 0;
  for (const q of V) R = Math.max(R, Math.hypot(q[0] - ctr[0], q[1] - ctr[1], q[2] - ctr[2]));
  return { V, F, labels, handles, ctr, R };
}

function rotAbout(p, A, B, al) {
  const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
  const l = Math.hypot(ux, uy, uz) || 1;
  const kx = ux / l, ky = uy / l, kz = uz / l;
  const vx = p[0] - A[0], vy = p[1] - A[1], vz = p[2] - A[2];
  const c = Math.cos(al), s = Math.sin(al), kd = kx * vx + ky * vy + kz * vz;
  const cx = ky * vz - kz * vy, cy = kz * vx - kx * vz, cz = kx * vy - ky * vx;
  return [A[0] + vx * c + cx * s + kx * kd * (1 - c), A[1] + vy * c + cy * s + ky * kd * (1 - c), A[2] + vz * c + cz * s + kz * kd * (1 - c)];
}

function faceNorm(pts) {
  const a = pts[0], b = pts[1], c = pts[2];
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const l = Math.hypot(n[0], n[1], n[2]) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

function solidFold(mesh, type, t) {
  const parent = (type === "cube" || type === "box") ? { 0: 2, 1: 2, 3: 2, 5: 2, 4: 3 } : type === "pyr" ? { 1: 0, 2: 0, 3: 0, 4: 0 } : null;
  if (!parent) return mesh.F.map((ix) => ix.map((i) => mesh.V[i].slice()));
  const hinge = {}, ang = {};
  for (const g of Object.keys(parent)) {
    const pf = mesh.F[parent[g]], cf = mesh.F[g];
    const sh = cf.filter((i) => pf.includes(i));
    if (sh.length < 2) continue;
    hinge[g] = [mesh.V[sh[0]], mesh.V[sh[1]]];
    const nc = faceNorm(cf.map((i) => mesh.V[i]));
    const np = faceNorm(pf.map((i) => mesh.V[i]));
    let a = Math.acos(Math.max(-1, Math.min(1, nc[0] * np[0] + nc[1] * np[1] + nc[2] * np[2])));
    const moved = rotAbout([nc[0] + 1, nc[1] + 1, nc[2] + 1], [1, 1, 1], [1 + hinge[g][1][0] - hinge[g][0][0], 1 + hinge[g][1][1] - hinge[g][0][1], 1 + hinge[g][1][2] - hinge[g][0][2]], a);
    const rv = [moved[0] - 1, moved[1] - 1, moved[2] - 1];
    if (rv[0] * np[0] + rv[1] * np[1] + rv[2] * np[2] < 0.99) a = -a;
    ang[g] = a;
  }
  return mesh.F.map((ix, fi) => ix.map((i) => {
    let q = mesh.V[i].slice();
    for (let g = String(fi); parent[g] !== undefined; g = String(parent[g])) {
      if (!hinge[g]) break;
      q = rotAbout(q, hinge[g][0], hinge[g][1], ang[g] * t);
    }
    return q;
  }));
}

function solidNet2d(type, d) {
  if (type === "cyl") {
    const w = 2 * Math.PI * d.r;
    return { kind: "cyl", width: w, height: d.h, radius: d.r };
  }
  if (type === "cone") {
    const s = Math.hypot(d.r, d.h);
    return { kind: "cone", slant: s, radius: d.r, angle: 2 * Math.PI * d.r / s };
  }
  return null;
}

function rollPieces(type, d, t) {
  const r = d.r, hh = d.h, N = 28, out = [];
  const disk = [];
  for (let i = 0; i < N; i++) {
    const w = i / N * Math.PI * 2;
    disk.push([r * Math.cos(w), 0, r * Math.sin(w)]);
  }
  out.push({ p: disk, o: disk.map((_, j) => [j, (j + 1) % N]) });
  const uA = Math.min(1, t / 0.55), uB = Math.max(0, (t - 0.55) / 0.45);
  if (type === "cyl") {
    const fl = Math.PI / 2 * uB, cf = Math.cos(fl), sf = Math.sin(fl);
    const down = (q) => [q[0], q[1] * cf - (q[2] - r) * sf, r + q[1] * sf + (q[2] - r) * cf];
    const rho = uA < 1 ? r / (1 - uA) : Infinity;
    const side = (ps, y) => {
      const sa = r * ps;
      let x, z;
      if (!Number.isFinite(rho)) { x = -sa; z = r; }
      else { const a = sa / rho; x = -rho * Math.sin(a); z = r - rho + rho * Math.cos(a); }
      return down([x, y, z]);
    };
    const th = Math.PI / 2 * uA, top = [];
    for (let i = 0; i < N; i++) {
      const w = -Math.PI + i / N * Math.PI * 2;
      const x = r * Math.cos(w), z = r * Math.sin(w);
      top.push(down([x, hh + (r - z) * Math.sin(th), r - (r - z) * Math.cos(th)]));
    }
    out.push({ p: top, o: top.map((_, j) => [j, (j + 1) % N]) });
    for (let j = 0; j < N; j++) {
      const p0 = -Math.PI + 2 * Math.PI * j / N, p1 = -Math.PI + 2 * Math.PI * (j + 1) / N;
      const p = [side(p0, 0), side(p1, 0), side(p1, hh), side(p0, hh)];
      const o = [[0, 1], [2, 3]];
      if (j === 0) o.push([3, 0]);
      if (j === N - 1) o.push([1, 2]);
      out.push({ p, o });
    }
  } else if (type === "cone") {
    const sl = Math.hypot(r, hh), be = Math.asin(Math.min(1, r / sl));
    const bp = be + (Math.PI / 2 - be) * uA, Ap = [0, hh, 0];
    const g = [0, -hh / sl, r / sl], m = [0, -r / sl, -hh / sl], e2 = [-1, 0, 0];
    const ax = [0, 1, 2].map((i) => g[i] * Math.cos(bp) + m[i] * Math.sin(bp));
    const e1 = [0, 1, 2].map((i) => g[i] * Math.sin(bp) - m[i] * Math.cos(bp));
    const ph = (Math.PI - Math.atan2(hh, r)) * uB, cph = Math.cos(ph), sph = Math.sin(ph);
    const down = (q) => [q[0], q[1] * cph - (q[2] - r) * sph, r + q[1] * sph + (q[2] - r) * cph];
    const gen = (ps) => {
      const al = ps * Math.sin(be), pp = Math.sin(bp) ? al / Math.sin(bp) : 0;
      const cb = Math.cos(bp), sb = Math.sin(bp), cs = Math.cos(pp), sn = Math.sin(pp);
      const dir = [0, 1, 2].map((i) => cb * ax[i] + sb * (cs * e1[i] + sn * e2[i]));
      return down([Ap[0] + sl * dir[0], Ap[1] + sl * dir[1], Ap[2] + sl * dir[2]]);
    };
    const ap = down(Ap);
    for (let j = 0; j < N; j++) {
      const o = [[1, 2]];
      if (j === 0) o.push([0, 1]);
      if (j === N - 1) o.push([2, 0]);
      out.push({ p: [ap, gen(-Math.PI + 2 * Math.PI * j / N), gen(-Math.PI + 2 * Math.PI * (j + 1) / N)], o });
    }
  }
  return out;
}

function rollSpan(type, d, t) {
  const pcs = rollPieces(type, d, t);
  const list = type === "cyl" ? pcs.slice(2) : pcs.slice(1);
  let lo = 1e9, hi = -1e9, y0 = 1e9, y1 = -1e9;
  for (const pc of list) for (const q of pc.p) {
    lo = Math.min(lo, q[0]); hi = Math.max(hi, q[0]);
    y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
  }
  return { width: hi - lo, ySpan: y1 - y0, pieces: pcs.length };
}
/* SOLID:END */

/* SCI:START */
function sciFresh() {
  return {
    tk: [], cur: 0, res: null, err: null, done: false, ans: 0, mem: 0,
    ang: "DEG", sh: false, al: false, hyp: false, rmode: "dec", hist: [], hi: 0, off: false, msg: "",
  };
}

function sciEval(tk, env) {
  let i = 0;
  const pk = () => tk[i];
  const isD = (t) => t !== undefined && /^[0-9.]$/.test(t);
  const ang = env.ang || "DEG";
  const tr = (x) => ang === "RAD" ? x : ang === "GRA" ? x * Math.PI / 200 : x * Math.PI / 180;
  const fr = (x) => ang === "RAD" ? x : ang === "GRA" ? x * 200 / Math.PI : x * 180 / Math.PI;
  const cl = (x) => Math.abs(x) < 1e-12 ? 0 : x;
  const isInt = (x) => Math.abs(x - Math.round(x)) < 1e-9;
  const fact = (x) => {
    if (!isInt(x) || x < 0 || x > 170) throw "M";
    let r = 1;
    for (let n = 2; n <= Math.round(x); n++) r *= n;
    return r;
  };
  const starts = (t) => t !== undefined && (isD(t) || t === "(" || t === "π" || t === "e" || t === "Ans" || t === "M" || t === "Ran#" || (t.length > 1 && t.endsWith("(") && t !== "^("));
  function fn(name, a, b) {
    if (name === "sin(") return cl(Math.sin(tr(a)));
    if (name === "cos(") return cl(Math.cos(tr(a)));
    if (name === "tan(") { const r = tr(a); if (Math.abs(Math.cos(r)) < 1e-12) throw "M"; return cl(Math.tan(r)); }
    if (name === "sin⁻¹(") { if (Math.abs(a) > 1) throw "M"; return fr(Math.asin(a)); }
    if (name === "cos⁻¹(") { if (Math.abs(a) > 1) throw "M"; return fr(Math.acos(a)); }
    if (name === "tan⁻¹(") return fr(Math.atan(a));
    if (name === "sinh(") return Math.sinh(a);
    if (name === "cosh(") return Math.cosh(a);
    if (name === "tanh(") return Math.tanh(a);
    if (name === "log(") {
      if (b !== undefined) { if (!(a > 0) || a === 1 || !(b > 0)) throw "M"; return Math.log(b) / Math.log(a); }
      if (!(a > 0)) throw "M";
      return Math.log10(a);
    }
    if (name === "ln(") { if (!(a > 0)) throw "M"; return Math.log(a); }
    if (name === "√(") { if (a < 0) throw "M"; return Math.sqrt(a); }
    if (name === "∛(") return Math.cbrt(a);
    if (name === "Abs(") return Math.abs(a);
    if (name === "10^(") return 10 ** a;
    if (name === "e^(") return Math.exp(a);
    throw "S";
  }
  function expr() {
    let v = term();
    while (pk() === "+" || pk() === "−") { const o = tk[i++]; const r = term(); v = o === "+" ? v + r : v - r; }
    return v;
  }
  function term() {
    let v = unary();
    for (;;) {
      const t = pk();
      if (t === "×") { i++; v *= unary(); }
      else if (t === "÷") { i++; const r = unary(); if (r === 0) throw "M"; v /= r; }
      else if (t === "P" || t === "C") {
        i++; const r = unary();
        if (!isInt(v) || !isInt(r) || r < 0 || r > v) throw "M";
        v = t === "P" ? fact(v) / fact(v - r) : fact(v) / (fact(r) * fact(v - r));
      } else if (starts(t)) v *= power();
      else break;
    }
    return v;
  }
  function unary() {
    if (pk() === "−" || pk() === "(−)") { i++; return -unary(); }
    if (pk() === "+") { i++; return unary(); }
    return power();
  }
  function power() {
    let b = frac();
    if (pk() === "^(") {
      i++; const e = expr(); if (pk() === ")") i++;
      b = b ** e;
      if (Number.isNaN(b)) throw "M";
    }
    return b;
  }
  function frac() {
    let v = postfix();
    while (pk() === "⌟") { i++; const r = postfix(); if (r === 0) throw "M"; v /= r; }
    return v;
  }
  function postfix() {
    let v = primary();
    for (;;) {
      const t = pk();
      if (t === "²") { i++; v *= v; }
      else if (t === "³") { i++; v = v * v * v; }
      else if (t === "⁻¹") { i++; if (v === 0) throw "M"; v = 1 / v; }
      else if (t === "!") { i++; v = fact(v); }
      else if (t === "%") { i++; v /= 100; }
      else break;
    }
    return v;
  }
  function primary() {
    const t = pk();
    if (t === undefined) throw "S";
    if (isD(t)) {
      let s = "";
      while (isD(pk())) s += tk[i++];
      if (s === "." || s.split(".").length > 2) throw "S";
      let v = parseFloat(s);
      if (pk() === "E") {
        i++; let sg = 1;
        if (pk() === "−" || pk() === "(−)") { sg = -1; i++; }
        let dig = "";
        while (pk() !== undefined && /^[0-9]$/.test(pk())) dig += tk[i++];
        if (!dig) throw "S";
        v *= 10 ** (sg * parseInt(dig, 10));
      }
      return v;
    }
    i++;
    if (t === "π") return Math.PI;
    if (t === "e") return Math.E;
    if (t === "Ans") return env.ans || 0;
    if (t === "M") return env.mem || 0;
    if (t === "Ran#") return Math.round(Math.random() * 1000) / 1000;
    if (t === "(") { const v = expr(); if (pk() === ")") i++; return v; }
    if (t.length > 1 && t.endsWith("(")) {
      const a = expr(); let b;
      if (pk() === ",") { i++; b = expr(); }
      if (pk() === ")") i++;
      return fn(t, a, b);
    }
    throw "S";
  }
  const v = expr();
  if (i < tk.length) throw "S";
  if (!Number.isFinite(v)) throw "M";
  return v;
}

function sciFrac(v) {
  const x = Math.abs(v);
  if (x < 1e-12) return null;
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1, y = x;
  for (let n = 0; n < 24; n++) {
    const a = Math.floor(y), hh = a * h1 + h0, kk = a * k1 + k0;
    h0 = h1; h1 = hh; k0 = k1; k1 = kk;
    if (kk > 99999) return null;
    if (Math.abs(x - hh / kk) < 1e-9 * Math.max(1, x)) {
      if (kk === 1) return null;
      return (v < 0 ? "-" : "") + hh + "/" + kk;
    }
    const fr = y - a;
    if (fr < 1e-12) break;
    y = 1 / fr;
  }
  return null;
}

function sciNum(v) {
  if (Object.is(v, -0) || v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e10 || a < 1e-6) {
    let e = Math.floor(Math.log10(a));
    let m = v / 10 ** e;
    if (Math.abs(m) >= 10) { m /= 10; e++; }
    return sciNum(m) + "×10^" + e;
  }
  const dec = Math.max(0, Math.min(10, 9 - Math.floor(Math.log10(a))));
  let s = v.toFixed(dec);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s.replace(".", ",");
}

function sciDms(v) {
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  const d = Math.floor(a + 1e-9);
  const mf = (a - d) * 60;
  const m = Math.floor(mf + 1e-7);
  const s = Math.max(0, Math.round((mf - m) * 6000) / 100);
  return sign + d + "°" + m + "′" + s + "″";
}

function sciEng(v) {
  if (v === 0) return "0";
  const e = Math.floor(Math.log10(Math.abs(v)) / 3) * 3;
  return sciNum(v / 10 ** e) + (e ? "×10^" + e : "");
}

function sciShow(st) {
  if (st.off) return { ind: "", ex: "", rs: "" };
  const ind = [st.sh ? "2nd" : "", st.al ? "ALPHA" : "", st.mem ? "M" : "", st.hyp ? "hyp" : "", st.ang, st.msg].filter(Boolean).join("   ");
  const D = { E: "ᴇ", "(−)": "-", P: "P", C: "C" };
  const t = st.tk.map((x) => D[x] || x);
  if (!st.done) t.splice(st.cur, 0, "|");
  let rs = "";
  if (st.err) rs = st.err === "M" ? "Math ERROR" : "Syntax ERROR";
  else if (st.res != null) {
    const v = st.res;
    rs = st.rmode === "frac" ? (sciFrac(v) || sciNum(v)) : st.rmode === "dms" ? sciDms(v) : st.rmode === "eng" ? sciEng(v) : sciNum(v);
  }
  return { ind, ex: t.join(""), rs };
}

function sciIns(st, tok) {
  if (st.done) {
    const cont = st.res != null && ["+", "−", "×", "÷", "²", "³", "⁻¹", "!", "^(", "⌟", "P", "C", "%"].includes(tok);
    st.tk = cont ? ["Ans"] : [];
    st.cur = st.tk.length;
    st.done = false; st.err = null; st.res = null;
  }
  st.tk.splice(st.cur, 0, tok);
  st.cur++;
}

function sciPress(st, id) {
  if (st.off) {
    if (id === "on") { st.off = false; st.tk = []; st.cur = 0; st.res = null; st.err = null; st.done = false; st.hyp = false; }
    return st;
  }
  if (id === "2nd") { st.sh = !st.sh; st.al = false; return st; }
  if (id === "alpha") { st.al = !st.al; st.sh = false; return st; }
  const sh = st.sh, al = st.al;
  st.sh = false; st.al = false;
  if (al) {
    if (id === "exp") sciIns(st, "e");
    else st.msg = "ALPHA";
    return st;
  }
  if (sh) {
    const m = { inv: "!", sqrt: "∛(", log: "10^(", ln: "e^(", sin: "sin⁻¹(", cos: "cos⁻¹(", tan: "tan⁻¹(", exp: "π", "×": "P", "÷": "C", ")": ",", "(": "%", ".": "Ran#" }[id];
    if (m) sciIns(st, m);
    else if (id === "ac") st.off = true;
    else if (id === "m+") { if (st.res != null) st.mem -= st.res; }
    else if (id === "rcl") { if (st.res != null) { st.mem = st.res; st.msg = "M"; } }
    return st;
  }
  const direct = { abs: "Abs(", cube: "³", inv: "⁻¹", logb: "log(", frac: "⌟", sqrt: "√(", sq: "²", pow: "^(", log: "log(", ln: "ln(", neg: "(−)", exp: "E", ans: "Ans", Ans: "Ans", rcl: "M" };
  if (/^[0-9.]$/.test(id) || ["+", "−", "×", "÷", "(", ")"].includes(id)) sciIns(st, id);
  else if (direct[id]) sciIns(st, direct[id]);
  else if (id === "sin" || id === "cos" || id === "tan") { sciIns(st, id + (st.hyp ? "h(" : "(")); st.hyp = false; }
  else if (id === "hyp") st.hyp = !st.hyp;
  else if (id === "=") {
    if (st.tk.length) {
      try {
        const v = sciEval(st.tk, st);
        st.res = v; st.ans = v; st.err = null; st.rmode = "dec";
        st.hist.push(st.tk.slice());
        if (st.hist.length > 20) st.hist.shift();
        st.hi = st.hist.length;
      } catch (e) {
        st.res = null; st.err = e === "M" ? "M" : "S";
      }
      st.done = true;
    }
  } else if (id === "ac" || id === "on") {
    st.tk = []; st.cur = 0; st.res = null; st.err = null; st.done = false; st.hyp = false;
  } else if (id === "del") {
    if (st.done) { st.done = false; st.err = null; st.res = null; st.cur = st.tk.length; }
    if (st.cur > 0) { st.tk.splice(st.cur - 1, 1); st.cur--; }
  } else if (id === "left" || id === "right") {
    if (st.done) { st.done = false; st.err = null; st.res = null; st.cur = id === "left" ? st.tk.length : 0; }
    else st.cur = id === "left" ? (st.cur > 0 ? st.cur - 1 : st.tk.length) : (st.cur < st.tk.length ? st.cur + 1 : 0);
  } else if (id === "up" || id === "down") {
    if (st.hist.length) {
      st.hi = id === "up" ? Math.max(0, st.hi - 1) : Math.min(st.hist.length - 1, st.hi + 1);
      st.tk = st.hist[st.hi].slice(); st.cur = st.tk.length; st.done = false; st.res = null; st.err = null;
    }
  } else if (id === "mode") {
    st.ang = st.ang === "DEG" ? "RAD" : st.ang === "RAD" ? "GRA" : "DEG";
  } else if (id === "fd") {
    if (st.done && st.res != null) st.rmode = st.rmode === "frac" ? "dec" : (sciFrac(st.res) ? "frac" : st.rmode);
  } else if (id === "dms") {
    if (st.done && st.res != null) st.rmode = st.rmode === "dms" ? "dec" : "dms";
  } else if (id === "eng") {
    if (st.done && st.res != null) st.rmode = st.rmode === "eng" ? "dec" : "eng";
  } else if (id === "m+") {
    if (st.done && st.res != null) st.mem += st.res;
  }
  return st;
}
/* SCI:END */

/* PDF:START */
function boardPdf(jpeg, imgW, imgH, opt) {
  const bytes = jpeg instanceof Uint8Array ? jpeg : Uint8Array.from(jpeg);
  let pw = 595.28, ph = 841.89, dw, dh, x, y;
  if (opt && opt.place) {
    const u = 72 / 25.4, p = opt.place;
    pw = p.pw * u; ph = p.ph * u;
    dw = p.iw * u; dh = p.ih * u;
    x = (pw - dw) / 2; y = (ph - dh) / 2;
  } else {
    const margin = 28, maxW = pw - margin * 2, maxH = ph - margin * 2;
    dw = maxW; dh = dw * imgH / Math.max(1, imgW);
    if (dh > maxH) { dh = maxH; dw = dh * imgW / Math.max(1, imgH); }
    x = (pw - dw) / 2; y = (ph - dh) / 2;
  }
  const stream = "q\n" + dw.toFixed(2) + " 0 0 " + dh.toFixed(2) + " " + x.toFixed(2) + " " + y.toFixed(2) + " cm\n/Im Do\nQ\n";
  const enc = new TextEncoder();
  const parts = [];
  const push = (s) => parts.push(typeof s === "string" ? enc.encode(s) : s);
  const size = () => parts.reduce((n, p) => n + p.length, 0);
  const offsets = [0];
  const obj = () => offsets.push(size());
  push("%PDF-1.4\n");
  obj(); push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  obj(); push("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
  obj(); push("3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pw + " " + ph + "] /Contents 4 0 R /Resources << /XObject << /Im 5 0 R >> >> >>\nendobj\n");
  obj(); push("4 0 obj\n<< /Length " + enc.encode(stream).length + " >>\nstream\n" + stream + "endstream\nendobj\n");
  obj();
  push("5 0 obj\n<< /Type /XObject /Subtype /Image /Width " + (imgW | 0) + " /Height " + (imgH | 0) + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + bytes.length + " >>\nstream\n");
  push(bytes);
  push("\nendstream\nendobj\n");
  const xrefAt = size();
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (let n = 1; n <= 5; n++) xref += String(offsets[n]).padStart(10, "0") + " 00000 n \n";
  push(xref);
  push("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xrefAt + "\n%%EOF");
  const out = new Uint8Array(size());
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
/* PDF:END */

/* BOARD:START */
function moveLineEnd(a, b, which, q) {
  const fix = which === "a" ? b : a;
  if (Math.hypot(q[0] - fix[0], q[1] - fix[1]) < 0.08) return null;
  const p = [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000];
  return which === "a" ? { a: p, b: [b[0], b[1]] } : { a: [a[0], a[1]], b: p };
}

function pdfPlacement(pxW, pxH, pxPerCm, fit) {
  const land = pxW >= pxH;
  const pw = land ? 297 : 210, ph = land ? 210 : 297;
  const mw = pw - 20, mh = ph - 24;
  const k = pxPerCm > 0 ? pxPerCm : 52;
  const iw0 = pxW / k * 10, ih0 = pxH / k * 10;
  let f = Math.max(iw0 / mw, ih0 / mh);
  if (!fit) f = Math.max(f, 1);
  if (Math.abs(f - 1) < 0.02) f = 1;
  return { iw: iw0 / f, ih: ih0 / f, f, pw, ph, land };
}

function tafelName(date) {
  const d = date instanceof Date ? date : new Date(date);
  const z = (n) => String(n).padStart(2, "0");
  return "Tafel " + z(d.getDate()) + "." + z(d.getMonth() + 1) + "." + d.getFullYear() + " " + z(d.getHours()) + "." + z(d.getMinutes()) + ".tafel";
}

function tafelClean(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.objs)) return null;
  const objs = [];
  for (const o of d.objs.slice(0, 20000)) {
    if (!o || typeof o !== "object" || typeof o.t !== "string" || !/^\w{1,20}$/.test(o.t)) continue;
    if (o.t === "img" && !(typeof o.src === "string" && /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=\s]+$/.test(o.src))) continue;
    objs.push(o);
  }
  const S = d.S && typeof d.S === "object" ? d.S : {};
  return {
    objs, S, solD: d.solD || null, solSk: d.solSk || null,
    geo: d.geo || null, comp: d.comp || null, lin: d.lin || null,
    fns: Array.isArray(d.fns) ? d.fns : null,
  };
}

function sketchGap(now, ref) {
  return now > ref * 2.5 + 0.05;
}
/* BOARD:END */

const SOL_PEN = { ink:"#20222b", blau:"#23829e", rot:"#d1343b", gruen:"#1f8a4c", orange:"#f5820a", violett:"#6e1f60" };

function solidEase(t) { return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2; }

function drawSolid(ctx, w, h, state) {
  const type = state.type || "cube";
  const d = state.d;
  const mesh = solidMesh(type, d);
  const unf = state.unf || 0;
  const yaw = state.yaw, pitch = state.pitch, zoom = state.zoom || 1;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  const useRoll = (type === "cyl" || type === "cone") && unf > 0.02;
  const roll = useRoll ? rollPieces(type, d, solidEase(unf)) : null;
  const folded = !useRoll && unf > 0 && type !== "cyl" && type !== "cone" ? solidFold(mesh, type, solidEase(unf)) : null;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const R = mesh.R || 1;
  const D = Math.max(R * 5.5, 8);
  const s = Math.min(w, h) * 0.36 / R * zoom;
  const X0 = w / 2, Y0 = h / 2 + 6;
  const cam = (p) => {
    const x = p[0] - mesh.ctr[0], y = p[1] - mesh.ctr[1], z = p[2] - mesh.ctr[2];
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
  };
  const scr = (q) => { const f = D / (D - q[2]); return [X0 + q[0] * s * f, Y0 - q[1] * s * f]; };
  const rotN = (n) => {
    const x1 = n[0] * cy + n[2] * sy, z1 = -n[0] * sy + n[2] * cy;
    return [x1, n[1] * cp - z1 * sp, n[1] * sp + z1 * cp];
  };
  const sources = roll
    ? roll.map((pc, fi) => ({ fi, ix: pc.p.map((_, i) => fi * 80 + i), pts3: pc.p, outline: pc.o }))
    : mesh.F.map((ix, fi) => ({ fi, ix, pts3: folded ? folded[fi] : ix.map((i) => mesh.V[i]), outline: null }));
  const faces = sources.map((src) => {
    const pts3 = src.pts3;
    let n = faceNorm(pts3);
    const c = [0, 0, 0];
    for (const q of pts3) { c[0] += q[0]; c[1] += q[1]; c[2] += q[2]; }
    c[0] /= pts3.length; c[1] /= pts3.length; c[2] /= pts3.length;
    if (n[0] * (c[0] - mesh.ctr[0]) + n[1] * (c[1] - mesh.ctr[1]) + n[2] * (c[2] - mesh.ctr[2]) < 0) n = n.map((v) => -v);
    const rn = rotN(n);
    const poly = pts3.map((p) => scr(cam(p)));
    return { fi: src.fi, ix: src.ix, outline: src.outline, pts3, n, c, poly, front: rn[2] > 0.02, z: cam(c)[2], li: Math.max(0, rn[0] * 0.35 + rn[1] * 0.75 + rn[2] * 0.55) };
  });
  const edges = new Map();
  faces.forEach((f) => {
    const pairs = f.outline || f.ix.map((_, i) => [i, (i + 1) % f.ix.length]);
    for (const [i, j] of pairs) {
      const a = f.ix[i], b = f.ix[j];
      const key = a < b ? a + "-" + b : b + "-" + a;
      if (!edges.has(key)) edges.set(key, { a: f.poly[i], b: f.poly[j], f: [] });
      edges.get(key).f.push(f);
    }
  });
  const order = faces.slice().sort((a, b) => a.z - b.z);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const f of order) {
    if (unf < 0.02 && !f.front) continue;
    const a = 0.08 + 0.28 * f.li;
    const r = Math.round(255 + (143 - 255) * a), g = Math.round(255 + (184 - 255) * a), b = Math.round(255 + (196 - 255) * a);
    ctx.beginPath();
    f.poly.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
    ctx.closePath();
    ctx.fillStyle = "rgb(" + r + "," + g + "," + b + ")";
    ctx.fill();
  }
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = "#9aa6b0";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  if (unf < 0.02) {
    for (const e of edges.values()) if (!e.f.some((f) => f.front)) { ctx.moveTo(e.a[0], e.a[1]); ctx.lineTo(e.b[0], e.b[1]); }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#1c2830";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (const e of edges.values()) {
    const vis = unf >= 0.02 || e.f.some((f) => f.front);
    if (vis) { ctx.moveTo(e.a[0], e.a[1]); ctx.lineTo(e.b[0], e.b[1]); }
  }
  ctx.stroke();
  const onFace = (q) => {
    const face = q && faces[q.f];
    if (!face) return null;
    const A = face.pts3[0], B = face.pts3[q.t], C = face.pts3[q.t + 1];
    if (!B || !C) return null;
    const l0 = 1 - q.l1 - q.l2;
    return {
      face,
      p: [A[0] * l0 + B[0] * q.l1 + C[0] * q.l2, A[1] * l0 + B[1] * q.l1 + C[1] * q.l2, A[2] * l0 + B[2] * q.l1 + C[2] * q.l2],
    };
  };
  if (state.sketches) {
    for (const st of state.sketches) {
      ctx.lineWidth = [1.6, 2.4, 3.4][st.w || 0];
      ctx.lineCap = "round";
      const scrPts = [];
      let pen = false, prev = null, prevP = null;
      st.pts.forEach((q) => {
        const hit = onFace(q);
        if (!hit) { pen = false; prev = q; prevP = null; return; }
        const sp = scr(cam(hit.p));
        scrPts.push(sp);
        if (prev && prevP && prev.f !== q.f) {
          const now = Math.hypot(hit.p[0] - prevP[0], hit.p[1] - prevP[1], hit.p[2] - prevP[2]);
          if (sketchGap(now, 0.12)) pen = false;
        }
        ctx.globalAlpha = hit.face.front ? 1 : 0.22;
        ctx.strokeStyle = SOL_PEN[st.c] || SOL_PEN.ink;
        ctx.beginPath();
        if (pen) { ctx.moveTo(scrPts[scrPts.length - 2][0], scrPts[scrPts.length - 2][1]); ctx.lineTo(sp[0], sp[1]); ctx.stroke(); }
        pen = true; prev = q; prevP = hit.p;
      });
      ctx.globalAlpha = 1;
      st.scr = scrPts;
    }
  }
  const handles = [];
  if (state.showDims && unf < 0.04) {
    ctx.font = "700 13px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const C0 = scr(cam(mesh.ctr));
    for (const m of mesh.labels) {
      const A = scr(cam(m.a)), B = scr(cam(m.b));
      const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
      if (m.aux) {
        ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d1343b"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.setLineDash([]);
      }
      let dx = -(B[1] - A[1]), dy = B[0] - A[0], l = Math.hypot(dx, dy) || 1;
      dx /= l; dy /= l;
      if ((mx - C0[0]) * dx + (my - C0[1]) * dy < 0) { dx = -dx; dy = -dy; }
      const tx = mx + dx * 14, ty = my + dy * 14;
      ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.strokeText(m.t, tx, ty);
      ctx.fillStyle = m.aux ? "#d1343b" : "#1c2830"; ctx.fillText(m.t, tx, ty);
    }
    for (const hnd of mesh.handles) {
      const q = scr(cam(hnd.at));
      handles.push({ p: hnd.p, x: q[0], y: q[1] });
      ctx.beginPath(); ctx.arc(q[0], q[1], 7, 0, Math.PI * 2);
      ctx.fillStyle = "#3c7892"; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
    }
  }
  return { handles, faces, unf };
}

function drawNetFlat(ctx, w, h, type, d) {
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  const net = solidNet2d(type, d);
  if (!net) return;
  const pad = 28;
  ctx.save();
  ctx.translate(w / 2, h / 2 + 8);
  ctx.strokeStyle = "#1c2830";
  ctx.fillStyle = "rgba(143,184,196,0.35)";
  ctx.lineWidth = 1.6;
  if (net.kind === "cyl") {
    const unit = Math.min((w - pad * 2) / (net.width + net.radius * 4), (h - pad * 2) / Math.max(net.height, net.radius * 2));
    const rw = net.width * unit, rh = net.height * unit, rr = net.radius * unit;
    ctx.beginPath(); ctx.rect(-rw / 2, -rh / 2, rw, rh); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-rw / 2 - rr - 8, 0, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(rw / 2 + rr + 8, 0, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    const unit = Math.min((w - pad * 2) / (net.slant * 2.4), (h - pad * 2) / (net.slant * 1.6));
    const R = net.slant * unit, ang = net.angle, rr = net.radius * unit;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R, -ang / 2, ang / 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, R + rr + 10, rr, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function solidPick(frame, x, y) {
  if (!frame || !frame.faces) return null;
  let best = null;
  for (const face of frame.faces) {
    if (frame.unf < 0.05 && !face.front) continue;
    const P = face.poly;
    if (!P || P.length < 3) continue;
    const P0 = P[0];
    for (let t = 1; t < P.length - 1; t++) {
      const A = P[t], B = P[t + 1];
      const den = (A[1] - B[1]) * (P0[0] - B[0]) + (B[0] - A[0]) * (P0[1] - B[1]);
      if (Math.abs(den) < 1e-6) continue;
      const l0 = ((A[1] - B[1]) * (x - B[0]) + (B[0] - A[0]) * (y - B[1])) / den;
      const l1 = ((B[1] - P0[1]) * (x - B[0]) + (P0[0] - B[0]) * (y - B[1])) / den;
      const l2 = 1 - l0 - l1;
      if (l0 >= -1e-3 && l1 >= -1e-3 && l2 >= -1e-3 && (!best || face.z > best.z)) best = { z: face.z, q: { f: face.fi, t, l1, l2 } };
    }
  }
  return best ? best.q : null;
}
