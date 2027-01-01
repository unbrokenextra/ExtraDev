
var EXPAND_MS = 560;
var MIN_HOLD_MS = 180;
var FADE_MS = 320;
function buildNoise(rgb) {
  const size = 96;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const r = Math.random();
    const a = r < 0.2 ? Math.random() * 255 : 0;
    img.data[i * 4] = rgb;
    img.data[i * 4 + 1] = rgb;
    img.data[i * 4 + 2] = rgb;
    img.data[i * 4 + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}
function setupNoise() {
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    const url = buildNoise(dark.matches ? 255 : 0);
    document.documentElement.style.setProperty("--m3-ripple-noise", `url("${url}")`);
  };
  apply();
  dark.addEventListener("change", apply);
}
function initM3Ripple() {
  setupNoise();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  document.addEventListener("pointerdown", (e) => {
    const host = e.target.closest("[data-ripple], [data-ripple-in]");
    if (!host || host.disabled) return;
    const surface = host.dataset.rippleIn ? host.querySelector(host.dataset.rippleIn) : host;
    if (!surface) return;
    host.classList.add("is-pressed");
    const rect = surface.getBoundingClientRect();
    const x = Math.min(Math.max(e.clientX - rect.left, 0), rect.width);
    const y = Math.min(Math.max(e.clientY - rect.top, 0), rect.height);
    const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));
    const size = radius * 2;
    const wave = document.createElement("span");
    wave.className = "m3-ripple-wave";
    wave.style.width = `${size}px`;
    wave.style.height = `${size}px`;
    wave.style.left = `${x - radius}px`;
    wave.style.top = `${y - radius}px`;
    wave.style.setProperty("--m3-ripple-ms", `${EXPAND_MS}ms`);
    wave.style.setProperty("--sx", `${Math.round(Math.random() * 90)}px`);
    wave.style.setProperty("--sy", `${Math.round(Math.random() * 90)}px`);
    wave.innerHTML = '<i class="m3-ripple-fill"></i><i class="m3-ripple-spark"></i>';
    surface.appendChild(wave);
    if (reduce.matches) wave.classList.add("is-static");
    const t0 = performance.now();
    const release = () => {
      host.classList.remove("is-pressed");
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      const wait = Math.max(0, MIN_HOLD_MS - (performance.now() - t0));
      setTimeout(() => {
        wave.classList.add("fade-out");
        setTimeout(() => wave.remove(), FADE_MS);
      }, wait);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
  });
}

var N = 360;
var TAU = Math.PI * 2;
var SVG_NS = "http://www.w3.org/2000/svg";
function norm(x, y) {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}
function roundedPolyline(verts) {
  const n = verts.length;
  const corners = verts.map((v, i) => {
    const p = verts[(i - 1 + n) % n];
    const q = verts[(i + 1) % n];
    const u1 = norm(p.x - v.x, p.y - v.y);
    const u2 = norm(q.x - v.x, q.y - v.y);
    const cos = Math.min(1, Math.max(-1, u1[0] * u2[0] + u1[1] * u2[1]));
    const alpha = Math.acos(cos);
    let d = v.r > 0 && alpha > 1e-3 && alpha < Math.PI - 1e-3 ? v.r / Math.tan(alpha / 2) : 0;
    return { v, u1, u2, alpha, d };
  });
  const f = corners.map(() => 1);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const len = Math.hypot(verts[j].x - verts[i].x, verts[j].y - verts[i].y);
    const total = corners[i].d + corners[j].d;
    if (total > len && total > 0) {
      const k = len / total;
      f[i] = Math.min(f[i], k);
      f[j] = Math.min(f[j], k);
    }
  }
  const pts = [];
  corners.forEach((c, i) => {
    const { v, u1, u2, alpha } = c;
    const d = c.d * f[i];
    if (d < 1e-6) {
      pts.push([v.x, v.y]);
      return;
    }
    const r = d * Math.tan(alpha / 2);
    const A = [v.x + u1[0] * d, v.y + u1[1] * d];
    const B = [v.x + u2[0] * d, v.y + u2[1] * d];
    const k = 4 / 3 * Math.tan((Math.PI - alpha) / 4) * r;
    const c1 = [A[0] - u1[0] * k, A[1] - u1[1] * k];
    const c2 = [B[0] - u2[0] * k, B[1] - u2[1] * k];
    const S = 14;
    for (let s = 0; s <= S; s++) {
      const t = s / S;
      const m = 1 - t;
      pts.push([
        m * m * m * A[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * B[0],
        m * m * m * A[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * B[1]
      ]);
    }
  });
  return pts;
}
function star(num, inner, rounding, rotDeg = 0) {
  const verts = [];
  const rot = rotDeg * Math.PI / 180;
  for (let i = 0; i < num * 2; i++) {
    const a = rot + i * Math.PI / num;
    const rad = i % 2 === 0 ? 1 : inner;
    verts.push({ x: rad * Math.cos(a), y: rad * Math.sin(a), r: rounding });
  }
  return verts;
}
function custom(base, reps, mirror) {
  const rel = base.map(([x, y, r]) => ({ x: x - 0.5, y: y - 0.5, r }));
  const rotate = (p, a) => ({
    x: p.x * Math.cos(a) - p.y * Math.sin(a),
    y: p.x * Math.sin(a) + p.y * Math.cos(a),
    r: p.r
  });
  const out = [];
  if (!mirror) {
    for (let k = 0; k < reps; k++) rel.forEach((p) => out.push(rotate(p, k * TAU / reps)));
    return out;
  }
  const s = Math.PI / reps;
  const axis = Math.atan2(rel[0].y, rel[0].x) + s;
  for (let k = 0; k < reps * 2; k++) {
    if (k % 2 === 0) {
      rel.forEach((p) => out.push(rotate(p, k * s)));
    } else {
      [...rel].reverse().forEach((p) => {
        const th = Math.atan2(p.y, p.x);
        const rad = Math.hypot(p.x, p.y);
        const m = 2 * axis - th;
        out.push(rotate({ x: rad * Math.cos(m), y: rad * Math.sin(m), r: p.r }, (k - 1) * s));
      });
    }
  }
  return out;
}
var DEFS = {
  circle: () => Array.from({ length: 64 }, (_, i) => ({ x: Math.cos(i * TAU / 64), y: Math.sin(i * TAU / 64), r: 0 })),
  sunny: () => star(8, 0.8, 0.15),
  cookie7: () => star(7, 0.75, 0.5, -90),
  cookie9: () => star(9, 0.8, 0.5, -90),
  cookie12: () => star(12, 0.8, 0.5, -90),
  verysunny: () => custom([[0.5, 1.08, 0.085], [0.358, 0.843, 0.085]], 8, false),
  cookie4: () => custom([[1.237, 1.236, 0.258], [0.5, 0.918, 0.233]], 4, false),
  cookie6: () => custom([[0.723, 0.884, 0.394], [0.5, 1.099, 0.398]], 6, false),
  clover4: () => custom([[0.5, 0.074, 0], [0.725, -0.099, 0.476]], 4, true),
  clover8: () => custom([[0.5, 0.036, 0], [0.758, -0.101, 0.209]], 8, false),
  burst: () => custom([[0.5, -6e-3, 6e-3], [0.592, 0.158, 6e-3]], 12, false),
  softburst: () => custom([[0.193, 0.277, 0.053], [0.176, 0.055, 0.053]], 10, false),
  flower: () => custom([[0.37, 0.187, 0], [0.416, 0.049, 0.381], [0.479, 1e-3, 0.095]], 8, true),
  pixel: () => custom(
    [
      [0.5, 0, 0],
      [0.704, 0, 0],
      [0.704, 0.065, 0],
      [0.843, 0.065, 0],
      [0.843, 0.148, 0],
      [0.926, 0.148, 0],
      [0.926, 0.296, 0],
      [1, 0.296, 0]
    ],
    2,
    true
  )
};
var SHAPE_NAMES = Object.keys(DEFS);
var cache =  new Map();
function radii(name) {
  if (cache.has(name)) return cache.get(name);
  const poly = roundedPolyline(DEFS[name]());
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  poly.forEach(([x, y]) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  });
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const r = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    const dx = Math.cos(k * TAU / N);
    const dy = Math.sin(k * TAU / N);
    let best = 0;
    for (let i = 0; i < poly.length; i++) {
      const A = poly[i];
      const B = poly[(i + 1) % poly.length];
      const ax = A[0] - cx, ay = A[1] - cy;
      const ex = B[0] - A[0], ey = B[1] - A[1];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = (ax * ey - ay * ex) / den;
      const u = (ax * dy - ay * dx) / den;
      if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9 && t > best) best = t;
    }
    r[k] = best;
  }
  let max = 0;
  for (let k = 0; k < N; k++) max = Math.max(max, r[k]);
  for (let k = 0; k < N; k++) r[k] = r[k] / max * 0.5;
  cache.set(name, r);
  return r;
}
function toPath(r, phi) {
  let d = "";
  for (let k = 0; k < N; k++) {
    const a = k * TAU / N + phi;
    d += `${k ? "L" : "M"}${(0.5 + r[k] * Math.cos(a)).toFixed(4)} ${(0.5 + r[k] * Math.sin(a)).toFixed(4)}`;
  }
  return d + "Z";
}
var defs = null;
var uid = 0;
function getDefs() {
  if (defs) return defs;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;";
  defs = document.createElementNS(SVG_NS, "defs");
  svg.appendChild(defs);
  document.body.appendChild(svg);
  return defs;
}
var easeOut = (t) => {
  const c1 = 1.1;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
var HOST_SEL = ".m3-grid-cell";
function initShapes() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll("[data-shape]:not([data-shape-ready])").forEach((el) => {
    const base = el.dataset.shape;
    if (!DEFS[base]) return;
    const hover = DEFS[el.dataset.shapeHover] ? el.dataset.shapeHover : base;
    el.dataset.shapeReady = "1";
    const id = `velt-shape-${uid++}`;
    const clip = document.createElementNS(SVG_NS, "clipPath");
    clip.setAttribute("id", id);
    clip.setAttribute("clipPathUnits", "objectBoundingBox");
    const path = document.createElementNS(SVG_NS, "path");
    clip.appendChild(path);
    getDefs().appendChild(clip);
    el.style.clipPath = `url(#${id})`;
    el.style.webkitClipPath = `url(#${id})`;
    const cur = Float32Array.from(radii(base));
    let phi = 0;
    path.setAttribute("d", toPath(cur, phi));
    let raf = 0;
    function go(targetName, targetPhi) {
      cancelAnimationFrame(raf);
      const to = radii(targetName);
      if (reduce.matches) {
        cur.set(to);
        phi = targetPhi;
        path.setAttribute("d", toPath(cur, phi));
        return;
      }
      const from = Float32Array.from(cur);
      const phi0 = phi;
      const t0 = performance.now();
      const dur = 560;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const e = easeOut(p);
        for (let k = 0; k < N; k++) cur[k] = from[k] + (to[k] - from[k]) * e;
        phi = phi0 + (targetPhi - phi0) * e;
        path.setAttribute("d", toPath(cur, phi));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    const host = el.closest(HOST_SEL) || el;
    host.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "touch") go(hover, Math.PI / 6);
    });
    host.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "touch") go(base, 0);
    });
    host.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch") return;
      go(hover, Math.PI / 6);
      const release = () => {
        window.removeEventListener("pointerup", release);
        window.removeEventListener("pointercancel", release);
        go(base, 0);
      };
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", release);
    });
  });
}
window.addEventListener("velt:shapes", () => initShapes());

var FPS_IDLE = 12;
var FPS_ACTIVE = 30;
var LEVELS = 5;
var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
var RIPPLE_LIFE = 2.2;
var MAX_RIPPLES = 8;
var RIPPLE_SPEED = 0.85;
var RIPPLE_WIDTH = 0.06;
var PULSE_LIFE = 1.4;
var TAU2 = Math.PI * 2;
var smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function hash(x, y, s) {
  let h = x * 374761393 + y * 668265263 + s * 2147483647 | 0;
  h = (h ^ h >>> 13) * 1274126177;
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
}
function initBgFx() {
  const back = document.querySelector(".fx-back");
  if (!back) return;
  const bctx = back.getContext("2d");
  if (!bctx) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  let cell = 5;
  let w = 0;
  let h = 0;
  let bImg = null;
  let rgb = [228, 228, 228];
  let heroA = 0.09;
  let sideA = 0.05;
  let snowA = 0.05;
  let ringA = 0.07;
  let raf = 0;
  let last = 0;
  let midCleared = false;
  let blanked = false;
  let sideOnlyMode = false;
  let sideArr = null;
  let hvRow = null;
  let gutterCells = 0;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, target: 0 };
  const ripples = [];
  const pulses = [];
  function readColor() {
    const c = getComputedStyle(document.documentElement).getPropertyValue("--m3-primary").trim();
    const m = /^#([0-9a-f]{6})$/i.exec(c);
    if (m) {
      const n = parseInt(m[1], 16);
      rgb = [n >> 16 & 255, n >> 8 & 255, n & 255];
    }
    const d = dark.matches;
    heroA = d ? 0.09 : 0.055;
    sideA = d ? 0.06 : 0.035;
    snowA = d ? 0.05 : 0.03;
    ringA = d ? 0.07 : 0.05;
  }
  function measureGutter() {
    const box = document.querySelector(".container");
    const inner = box ? box.getBoundingClientRect().width : window.innerWidth;
    gutterCells = Math.max(0, Math.floor((window.innerWidth - inner) / 2 / cell));
  }
  function resize() {
    const area = window.innerWidth * window.innerHeight;
    cell = Math.max(window.innerWidth < 700 ? 6 : 5, Math.ceil(Math.sqrt(area / 65e3)));
    measureGutter();
    const nw = Math.max(8, Math.ceil(window.innerWidth / cell));
    const nh = Math.max(8, Math.ceil(window.innerHeight / cell));
    if (nw === w && nh === h) return;
    w = nw;
    h = nh;
    back.width = w;
    back.height = h;
    bImg = bctx.createImageData(w, h);
    drawBack(performance.now() / 1e3);
  }
  function isHome() {
    return document.body.classList.contains("is-home");
  }
  function drawBack(t) {
    if (!bImg) return;
    const d = bImg.data;
    const aspect = w / h;
    ptr.x += (ptr.tx - ptr.x) * 0.14;
    ptr.y += (ptr.ty - ptr.y) * 0.14;
    ptr.on += (ptr.target - ptr.on) * 0.08;
    const mobile = window.innerWidth < 700;
    const sideK = mobile || gutterCells < 3 ? 0 : 1;
    const ringBoost = mobile ? 1.5 : 1;
    const ringW = mobile ? RIPPLE_WIDTH * 1.35 : RIPPLE_WIDTH;
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      const over = ripples.length - MAX_RIPPLES;
      if (over > 0 && i < over) r.life = Math.min(r.life, t - r.t0 + 0.45);
      const age = t - r.t0;
      if (age >= r.life) {
        ripples.splice(i, 1);
        continue;
      }
      const u = age / r.life;
      const fadeIn = Math.min(1, age / 0.08);
      r.env = fadeIn * (1 - u) * (1 - u);
      r.radius = age * RIPPLE_SPEED;
      const lo = Math.max(0, r.radius - ringW * 3.2);
      const hi = r.radius + ringW * 3.2;
      r.lo = lo * lo;
      r.hi = hi * hi;
    }
    let pulseTotal = 0;
    for (let i = pulses.length - 1; i >= 0; i--) {
      const u = (t - pulses[i].t0) / PULSE_LIFE;
      if (u >= 1) {
        pulses.splice(i, 1);
        continue;
      }
      pulses[i].env = Math.min(1, (t - pulses[i].t0) / 0.1) * (1 - u) * (1 - u);
      pulseTotal += pulses[i].env;
    }
    pulseTotal = Math.min(1, pulseTotal);
    const heroK = isHome() ? 1 - smooth(0.1, 0.85, window.scrollY / window.innerHeight) : 0;
    const quiet = heroK < 1e-3 && ripples.length === 0 && pulses.length === 0 && ptr.on < 0.02;
    if (quiet && sideK === 0) {
      if (!blanked) {
        bctx.clearRect(0, 0, w, h);
        blanked = true;
      }
      return "idle";
    }
    blanked = false;
    const sideOnly = heroK < 1e-3 && ripples.length === 0 && ptr.on < 0.02;
    sideOnlyMode = sideOnly;
    const band = Math.min(Math.ceil(w / 2), gutterCells + 4);
    const xL = sideOnly ? Math.min(w, band) : w;
    const xR = sideOnly ? Math.max(xL, w - band) : w;
    if (sideOnly && !midCleared) {
      for (let y = 0; y < h; y++) for (let x = xL; x < xR; x++) d[(y * w + x) * 4 + 3] = 0;
      midCleared = true;
    }
    if (!sideOnly) midCleared = false;
    const b1x = aspect * (0.8 + 0.05 * Math.sin(t * 0.22));
    const b1y = 0.2 + 0.05 * Math.cos(t * 0.17);
    const b2x = aspect * (0.12 + 0.05 * Math.sin(t * 0.13 + 1));
    const b2y = 0.5 + 0.05 * Math.cos(t * 0.1);
    const b3x = aspect * (0.5 + 0.06 * Math.sin(t * 0.09 + 2));
    if (!sideArr || sideArr.length !== w) sideArr = new Float32Array(w);
    if (!hvRow || hvRow.length !== w) hvRow = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      const X = x / w * aspect;
      const edge = Math.min(X, aspect - X);
      sideArr[x] = Math.exp(-((edge / 0.16) ** 2)) * sideK;
    }
    for (let y = 0; y < h; y++) {
      const Y = y / h;
      const fade = 1 - smooth(0.3, 1, Y);
      const heroRow = heroK * fade;
      const hvFresh = (y & 1) === 0;
      for (let x = 0; x < w; x++) {
        if (x === xL && xL < xR) {
          x = xR - 1;
          continue;
        }
        const X = x / w * aspect;
        let hv = 0;
        if (heroRow > 1e-3 && !hvFresh) {
          hv = hvRow[x];
        } else if (heroRow > 1e-3 && (x & 1) === 1 && x > 0) {
          hv = hvRow[x - 1];
          hvRow[x] = hv;
        } else if (heroRow > 1e-3) {
          const e1 = (X - b1x) ** 2 + (Y - b1y) ** 2;
          const e2 = (X - b2x) ** 2 + (Y - b2y) ** 2;
          const e3 = (X - b3x) ** 2 + Y ** 2;
          hv = Math.max(
            0,
            Math.exp(-e1 / 0.3) + 0.7 * Math.exp(-e2 / 0.25) + 0.5 * Math.exp(-e3 / 0.2) + 0.07 * Math.sin(X * 7 + Y * 4 + t * 0.35)
          ) * heroRow;
          hvRow[x] = hv;
        }
        const sideMask = sideArr[x];
        let sv = sideMask * (0.55 + 0.45 * Math.sin(Y * 5 + t * 0.25 + (X < aspect / 2 ? 0 : 2.1)));
        if (pulseTotal > 2e-3 && sideMask > 0.01) {
          let near = 0;
          for (let i2 = 0; i2 < pulses.length; i2++) near += pulses[i2].env * (0.35 + 0.65 * Math.exp(-(((Y - pulses[i2].y) / 0.28) ** 2)));
          const ph = hash(x, y, 3) * TAU2;
          sv = Math.max(0, Math.min(1.2, sv + sideMask * Math.min(1, near) * 0.75 * Math.sin(ph + t * 3.2)));
        }
        let pv = 0;
        if (ptr.on > 0.01) {
          const ep = (X - ptr.x) ** 2 + (Y - ptr.y) ** 2;
          pv = 0.5 * ptr.on * Math.exp(-ep / 0.012);
        }
        let rv = 0;
        for (let i2 = 0; i2 < ripples.length; i2++) {
          const r = ripples[i2];
          const dx = X - r.x;
          const dy = Y - r.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < r.lo || d2 > r.hi) continue;
          const k = (Math.sqrt(d2) - r.radius) / ringW;
          rv += Math.exp(-k * k) * r.env;
        }
        const bay = BAYER[(y & 3) * 4 + (x & 3)];
        const q1 = Math.floor(Math.min(1.25, hv + pv) * LEVELS + bay);
        const q2 = Math.floor(sv * LEVELS * 0.8 + bay);
        let a = Math.min(q1, LEVELS * 1.25) / LEVELS * heroA + Math.min(q2, LEVELS) / LEVELS * sideA;
        if (rv > 0.01) {
          const q3 = Math.floor(Math.min(1.2, rv) * LEVELS + bay);
          a += Math.min(q3, LEVELS) / LEVELS * ringA * ringBoost;
        }
        if (heroRow > 0.05) {
          const ph = hash(x, y, 1);
          const cyc = t * 0.22 + ph;
          const cycle = Math.floor(cyc);
          if (hash(x, y, 7 + cycle) > 0.985) {
            const s = Math.sin(Math.PI * (cyc - cycle));
            a += snowA * s * s * heroRow;
          }
        }
        const i = (y * w + x) * 4;
        d[i] = rgb[0];
        d[i + 1] = rgb[1];
        d[i + 2] = rgb[2];
        d[i + 3] = Math.round(Math.min(1, a) * 255);
      }
    }
    bctx.putImageData(bImg, 0, 0);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const active = ripples.length > 0 || pulses.length > 0 || ptr.on > 0.02;
    const fps = active ? FPS_ACTIVE : sideOnlyMode ? 12 : FPS_IDLE;
    if (now - last < 1e3 / fps) return;
    last = now;
    if (drawBack(now / 1e3) === "idle") stop();
  }
  function start() {
    if (raf || reduce.matches || document.hidden) return;
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  function toField(clientX, clientY) {
    return {
      x: clientX / window.innerWidth * (w / h),
      y: clientY / window.innerHeight
    };
  }
  function addRipple(clientX, clientY) {
    const p = toField(clientX, clientY);
    const inHero = isHome() && window.scrollY < window.innerHeight * 0.6;
    if (!inHero) {
      if (window.innerWidth >= 700) {
        pulses.push({ y: p.y, t0: performance.now() / 1e3, env: 0 });
        if (pulses.length > 4) pulses.shift();
        start();
      }
      return;
    }
    ripples.push({ x: p.x, y: p.y, t0: performance.now() / 1e3, life: RIPPLE_LIFE, env: 0, radius: 0, lo: 0, hi: 0 });
    start();
  }
  readColor();
  resize();
  if (!reduce.matches) {
    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch") return;
        const p = toField(e.clientX, e.clientY);
        if (ptr.on < 0.02) {
          ptr.x = p.x;
          ptr.y = p.y;
        }
        ptr.tx = p.x;
        ptr.ty = p.y;
        ptr.target = 1;
      },
      { passive: true }
    );
    document.documentElement.addEventListener("pointerleave", () => ptr.target = 0);
    let down = null;
    window.addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType === "touch") {
          down = { x: e.clientX, y: e.clientY };
        } else {
          addRipple(e.clientX, e.clientY);
        }
      },
      { passive: true }
    );
    window.addEventListener(
      "pointerup",
      (e) => {
        if (e.pointerType !== "touch" || !down) return;
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10) addRipple(e.clientX, e.clientY);
        down = null;
      },
      { passive: true }
    );
    window.addEventListener("pointercancel", () => down = null, { passive: true });
  }
  window.addEventListener("resize", () => {
    resize();
    start();
  });
  window.addEventListener("scroll", start, { passive: true });
  dark.addEventListener("change", () => {
    readColor();
    drawBack(performance.now() / 1e3);
  });
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
  start();
}

var SPY_OF = { projects: "projects", team: "team", stack: "stack", contact: "contact" };
function initHeader() {
  const header = document.querySelector(".bio-nav");
  const sync = () => {
    if (!header) return;
    document.documentElement.style.setProperty("--header-h", `${Math.round(header.offsetHeight)}px`);
  };
  sync();
  if (header) new ResizeObserver(sync).observe(header);
  window.addEventListener("resize", sync);
  const links = document.querySelectorAll("[data-spy]");
  const hero = document.querySelector(".bio-hero");
  const ids = Object.keys(SPY_OF);
  let ticking = false;
  const spy = () => {
    ticking = false;
    let cur = null;
    const line = (header?.offsetHeight || 60) + window.innerHeight * 0.25;
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= line) cur = SPY_OF[id];
    }
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      const target = document.getElementById(location.hash.slice(1));
      cur = target && SPY_OF[target.id] && target.getBoundingClientRect().top >= 0 ? target.id : "contact";
    }
    links.forEach((l) => l.classList.toggle("is-current", l.dataset.spy === cur));
    if (hero) document.body.classList.toggle("at-hero", window.scrollY < hero.offsetHeight * 0.6);
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(spy);
      }
    },
    { passive: true }
  );
  window.addEventListener("hashchange", spy);
  spy();
}
function initReveal() {
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    els.forEach((e) => e.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
  );
  els.forEach((e) => io.observe(e));
}
function initLainy() {
  const figs = document.querySelectorAll(".bio-head .lny, .bio-tabs .lny, .lny-sit");
  if (!("IntersectionObserver" in window)) {
    figs.forEach((f) => f.classList.add("is-seen"));
  } else {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-seen");
        io.unobserve(e.target);
      }),
      { rootMargin: "0px 0px -12% 0px" }
    );
    figs.forEach((f) => io.observe(f));
  }
  const fig = document.querySelector(".lny-hero-fig");
  if (!fig || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let hop = null;
  document.querySelector(".lny-hero").addEventListener("click", () => {
    if (hop) hop.cancel();
    hop = fig.animate(
      [
        { transform: "scale(1, 1) rotate(0deg)" },
        { transform: "scale(1.035, 0.95) rotate(0deg)", offset: 0.2 },
        { transform: "scale(0.975, 1.04) rotate(-1.6deg)", offset: 0.5 },
        { transform: "scale(1.01, 0.99) rotate(0.8deg)", offset: 0.75 },
        { transform: "scale(1, 1) rotate(0deg)" }
      ],
      { duration: 640, easing: "ease-out" }
    );
  });
}
document.documentElement.classList.add("js");
initLainy();
initM3Ripple();
initHeader();
initReveal();
initShapes();
initBgFx();
