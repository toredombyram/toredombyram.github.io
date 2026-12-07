/* The dombra drawn in points (WebGL): the top of the page. Built after the page has loaded, paused when off screen.
   No WebGL: the canvas stays hidden and the photograph under it shows. */
(function () {
  function startDombra() {
const TAU = Math.PI * 2;
const cv = document.querySelector('[data-dombra]');
if (!cv) return;
const gl = cv.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' }) || cv.getContext('experimental-webgl');
if (!gl) return;                                   /* no WebGL: the photograph under the canvas stays */
/* a phone gets fewer points (and larger ones), so it stays smooth */
const SMALL = Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
const Q = SMALL ? 0.38 : 1;
const nq = (n) => Math.round(n * Q);

/* ---------- helpers ---------- */
let _s = 20261208;
function rand() { _s = (_s * 1664525 + 1013904223) >>> 0; return _s / 4294967296; }
const rnd = (a, b) => a + rand() * (b - a);
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lerp3 = mix3;
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const Z3 = [0, 0, 0];

// vertex: pos(3) col(3) nrm(3) seed w obj kind  = 13 floats
// kind 0 = lit surface (w = gloss), 1 = fur (w = sway weight), 2 = string (w = vibration envelope), 3 = plain
const PTS = [], FUR = [], CONN = [];
function put(arr, p, c, n, seed, w, obj, kind) { arr.push(p[0], p[1], p[2], c[0], c[1], c[2], n[0], n[1], n[2], seed, w, obj, kind); }
function jit(c, k0 = 0.86, k1 = 1.13) { let k = rnd(k0, k1); if (rand() < 0.035) k *= 1.35; return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]; }

/* ---------- dombra dimensions (local space, y = 0 at bottom of body, soundboard at z = 0) ---------- */
const Lb = 1.6, Wb = 0.58, Dmax = 0.42, Ln = 1.6, Lh = 0.33, yBr = 0.36, yN = Lb + Ln;
const fRaw = t => Math.sqrt(t) * Math.pow(1 - t, 1.1);
const gRaw = t => Math.pow(t, 0.45) * Math.pow(1 - t, 0.9);
let fMax = 0, gMax = 0;
for (let i = 1; i < 1000; i++) { const t = i / 1000; fMax = Math.max(fMax, fRaw(t)); gMax = Math.max(gMax, gRaw(t)); }
const hw = t => { t = clamp(t); return Wb * fRaw(t) / fMax + 0.064 * Math.pow(t, 6); };     // half width of the body
const dep = t => { t = clamp(t); return Dmax * gRaw(t) / gMax + 0.085 * Math.pow(t, 6); }; // depth of the bowl
const neckW = y => 0.066 - 0.012 * clamp((y - Lb) / Ln);
const neckD = y => 0.085 - 0.017 * clamp((y - Lb) / Ln);
const FRETS = [2, 3, 4, 5, 7, 8, 9, 10, 12, 14, 15, 16, 17, 19].map(k => yN - (yN - yBr) * (1 - Math.pow(2, -k / 12))).filter(y => y > Lb + 0.04);

/* ---------- 2D textures painted on an offscreen canvas, then sampled per point ---------- */
function makeTex(x0, x1, y0, y1, S, draw) {
  const W = Math.ceil((x1 - x0) * S), H = Math.ceil((y1 - y0) * S);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.setTransform(S, 0, 0, -S, -x0 * S, y1 * S);
  g.lineCap = 'round'; g.lineJoin = 'round';
  draw(g);
  const d = g.getImageData(0, 0, W, H).data;
  return (x, y) => {
    const px = clamp(Math.round((x - x0) * S), 0, W - 1), py = clamp(Math.round((y1 - y) * S), 0, H - 1), i = (py * W + px) * 4;
    return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255];
  };
}
function bodyPath(g) {
  g.beginPath(); const N = 220;
  for (let i = 0; i <= N; i++) { const t = i / N; g.lineTo(hw(t), t * Lb); }
  for (let i = N; i >= 0; i--) { const t = i / N; g.lineTo(-hw(t), t * Lb); }
  g.closePath();
}
function spruce(g) {
  g.fillStyle = '#e0be8a'; g.fillRect(-2, -2, 4, 6);
  for (let i = 0; i < 50; i++) {
    g.fillStyle = rand() < 0.5 ? `rgba(185,130,70,${rnd(.04, .11)})` : `rgba(245,220,175,${rnd(.04, .12)})`;
    g.fillRect(rnd(-.7, .7), -0.1, rnd(.01, .07), 2);
  }
  for (let i = 0; i < 1100; i++) {
    const x = rnd(-.7, .7), ph = rnd(0, TAU);
    g.strokeStyle = `rgba(135,82,38,${rnd(.05, .28)})`; g.lineWidth = rnd(.0008, .003);
    g.beginPath(); for (let y = -0.05; y <= 1.7; y += 0.04) g.lineTo(x + 0.0035 * Math.sin(y * 5 + ph) + 0.002 * Math.sin(y * 17 + ph * 2), y); g.stroke();
  }
}
function burl(g, base) {
  g.fillStyle = base; g.fillRect(-2, -2, 4, 6);
  for (let i = 0; i < 2600; i++) {
    const r = rnd(.003, .018);
    g.fillStyle = rand() < 0.5 ? `rgba(55,12,6,${rnd(.15, .45)})` : `rgba(195,90,55,${rnd(.12, .32)})`;
    g.beginPath(); g.ellipse(rnd(-.7, .7), rnd(-.05, 1.75), r, r * rnd(.4, 1), rnd(0, TAU), 0, TAU); g.fill();
  }
  for (let i = 0; i < 160; i++) {
    g.strokeStyle = `rgba(60,15,8,${rnd(.15, .35)})`; g.lineWidth = rnd(.001, .003);
    const a = rnd(0, TAU); g.beginPath(); g.arc(rnd(-.7, .7), rnd(-.05, 1.75), rnd(.008, .04), a, a + rnd(1.5, 3.5)); g.stroke();
  }
}
// "koshkar muiz" – ram-horn ornament: unit horn = short stem + inward log spiral
function hornPath(g) {
  g.beginPath(); g.moveTo(0, -0.38); g.lineTo(0, 0);
  for (let a = 0; a <= 10.6; a += 0.05) { const th = Math.PI - a, R = Math.exp(-0.21 * a); g.lineTo(1 + R * Math.cos(th), R * Math.sin(th)); }
}
function koshkar(g, cx, cy, R, dark, light, wD, wL, lowK = 0.72) {
  const parts = [[1, 1, 1], [-1, 1, 1], [1, -1, lowK], [-1, -1, lowK]];
  for (const [col, w] of [[dark, wD], [light, wL]]) {
    if (!col) continue;
    g.strokeStyle = col;
    for (const [sx, sy, k] of parts) {
      g.save(); g.translate(cx, cy + sy * R * 0.38 * k); g.scale(sx * R * k, sy * R * k);
      g.lineWidth = w / (R * k); hornPath(g); g.stroke(); g.restore();
    }
    g.lineWidth = w;
    g.beginPath(); g.moveTo(cx, cy + R * 0.38); g.quadraticCurveTo(cx + R * 0.3, cy + R * 0.85, cx, cy + R * 1.35);
    g.quadraticCurveTo(cx - R * 0.3, cy + R * 0.85, cx, cy + R * 0.38); g.stroke();
    g.beginPath(); g.moveTo(cx, cy - R * 0.3 * lowK); g.lineTo(cx, cy - R * 1.05 * lowK); g.stroke();
  }
}
const inlayY = x => { const a = Math.abs(x); return 0.93 - 0.06 * Math.exp(-((x / 0.075) ** 2)) + 0.1 * a + 0.022 * Math.cos(a * 26) * smooth(0.06, 0.16, a); };
function inlayPath(g) { g.beginPath(); g.moveTo(-0.7, 2); for (let x = -0.7; x <= 0.7001; x += 0.004) g.lineTo(x, inlayY(x)); g.lineTo(0.7, 2); g.closePath(); }
function edgeTone(g) {
  g.save(); bodyPath(g); g.clip();
  g.lineWidth = 0.09; g.strokeStyle = 'rgba(160,95,40,0.22)'; bodyPath(g); g.stroke();
  g.lineWidth = 0.035; g.strokeStyle = 'rgba(110,58,22,0.3)'; bodyPath(g); g.stroke();
  g.restore();
}
function binding(g) { g.lineWidth = 0.016; g.strokeStyle = '#2a130b'; bodyPath(g); g.stroke(); }

// Dombra B (front, as in the photo): red burl cap with ornament, triangular sound-hole surround, bottom inlay
const texTopB = makeTex(-0.62, 0.62, -0.02, Lb + 0.02, 800, g => {
  spruce(g); edgeTone(g);
  g.save(); bodyPath(g); g.clip();
  g.save(); inlayPath(g); g.clip(); burl(g, '#8c3020');
  koshkar(g, 0, 1.2, 0.074, '#1e0a06', '#efe2c4', 0.026, 0.013);
  for (const s of [-1, 1]) { koshkar(g, s * 0.2, 1.04, 0.036, '#1e0a06', '#efe2c4', 0.017, 0.008, 0.6); koshkar(g, s * 0.11, 1.36, 0.022, '#1e0a06', '#efe2c4', 0.011, 0.005, 0.6); }
  for (let i = -9; i <= 9; i++) { const x = i * 0.034; g.fillStyle = '#efe2c4'; g.beginPath(); g.arc(x, inlayY(x) + 0.03, 0.0055, 0, TAU); g.fill(); }
  g.restore();
  g.lineWidth = 0.014; g.strokeStyle = '#1a0805'; inlayPath(g); g.stroke();
  g.lineWidth = 0.004; g.strokeStyle = '#f1e4c8'; g.save(); g.translate(0, 0.012); inlayPath(g); g.restore(); g.stroke();
  // sound hole surround
  const sh = (r) => { g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, rr = r * (1 + 0.16 * Math.cos(3 * (a - Math.PI / 2))); g.lineTo(rr * Math.cos(a), 0.955 + rr * Math.sin(a)); } g.closePath(); };
  g.fillStyle = '#6e2216'; sh(0.062); g.fill();
  g.lineWidth = 0.007; g.strokeStyle = '#efe2c4'; sh(0.062); g.stroke();
  g.lineWidth = 0.004; g.strokeStyle = '#1a0805'; sh(0.072); g.stroke();
  g.fillStyle = '#0b0503'; g.beginPath(); g.arc(0, 0.955, 0.026, 0, TAU); g.fill();
  g.lineWidth = 0.004; g.strokeStyle = '#2b0f08'; g.stroke();
  // bottom arch inlay
  const arch = () => { g.beginPath(); g.moveTo(-0.1, -0.05); g.lineTo(-0.1, 0.11); g.quadraticCurveTo(-0.092, 0.19, 0, 0.225); g.quadraticCurveTo(0.092, 0.19, 0.1, 0.11); g.lineTo(0.1, -0.05); g.closePath(); };
  g.save(); arch(); g.clip(); burl(g, '#8c3020'); koshkar(g, 0, 0.095, 0.029, '#1e0a06', '#efe2c4', 0.011, 0.005, 0.8); g.restore();
  g.lineWidth = 0.012; g.strokeStyle = '#1a0805'; arch(); g.stroke();
  g.lineWidth = 0.004; g.strokeStyle = '#f1e4c8'; arch(); g.stroke();
  g.restore();
  binding(g);
});
// head paddle of dombra B
const headHW = s => { s = clamp(s); let w = 0.058 + 0.036 * smooth(0, 0.55, s); if (s > 0.78) w *= Math.sqrt(Math.max(0, 1 - (s - 0.78) / 0.22)); return w; };
function headPath(g) { g.beginPath(); for (let i = 0; i <= 100; i++) { const s = i / 100; g.lineTo(headHW(s), s * Lh); } for (let i = 100; i >= 0; i--) { const s = i / 100; g.lineTo(-headHW(s), s * Lh); } g.closePath(); }
const texHeadB = makeTex(-0.11, 0.11, -0.01, Lh + 0.01, 1600, g => {
  burl(g, '#7c2416');
  koshkar(g, 0, 0.185, 0.031, '#1e0a06', '#efe2c4', 0.012, 0.0055, 0.8);
  koshkar(g, 0, 0.072, 0.019, '#1e0a06', '#efe2c4', 0.009, 0.004, 0.7);
  g.save(); headPath(g); g.clip(); g.lineWidth = 0.014; g.strokeStyle = '#1a0805'; headPath(g); g.stroke();
  g.lineWidth = 0.003; g.strokeStyle = '#efe2c4'; g.save(); g.translate(0, 0.004); g.scale(0.86, 0.96); headPath(g); g.restore(); g.stroke(); g.restore();
});

/* ---------- 3D builders ---------- */
const at = (D, p) => [D.cx + p[0], D.y0 + p[1], p[2]];

function addBowl(D, n) {
  const B = (t, ph) => [hw(t) * Math.cos(ph), t * Lb, -dep(t) * Math.sin(ph)];
  const NS = D.staves;
  let made = 0;
  while (made < n) {
    const t = rand(), ph = rand() * Math.PI, h = hw(t), d = dep(t);
    if (rand() * Wb > Math.hypot(h * Math.sin(ph), d * Math.cos(ph)) * (0.25 + 0.75 * Math.sqrt(t))) continue;
    const P = B(t, ph), e = 0.002;
    const Pt = B(Math.min(1, t + e), ph), Pp = B(t, ph + e);
    let nr = norm(cross([Pt[0] - P[0], Pt[1] - P[1], Pt[2] - P[2]], [Pp[0] - P[0], Pp[1] - P[1], Pp[2] - P[2]]));
    if (nr[0] * P[0] + nr[2] * (P[2] + 0.02) < 0) nr = [-nr[0], -nr[1], -nr[2]];
    const q = ph / Math.PI * NS, id = Math.floor(q), fr = q - Math.round(q);
    const arc = Math.PI * 0.5 * (h + d) / NS;
    let c;
    if (Math.abs(fr) * arc < 0.0042 && t > 0.03) c = D.strip;
    else {
      const tone = 0.82 + 0.3 * hash(id + D.obj * 31);
      const gr = 0.5 + 0.5 * Math.sin(t * Lb * 34 + 3 * Math.sin(ph * NS * 2.3 + id) + id * 7);
      c = mix3(D.woodA, D.woodB, Math.pow(gr, 3) * 0.75).map(v => v * tone);
    }
    if (ph < 0.035 || ph > Math.PI - 0.035) c = [0.12, 0.05, 0.03];
    put(PTS, at(D, P), jit(c), nr, rand(), 0.85, D.obj, 0);
    made++;
  }
}
function addTop(D, tex, n) {
  let m = 0;
  while (m < n) {
    const y = rand() * Lb, x = rnd(-Wb, Wb);
    if (Math.abs(x) > hw(y / Lb)) continue;
    put(PTS, at(D, [x, y, 0.002]), jit(tex(x, y), 0.9, 1.1), [0, 0, 1], rand(), 0.35, D.obj, 0);
    m++;
  }
}
function addNeck(D, n) {
  const y0 = Lb - 0.04, y1 = yN;
  const mid = FRETS.slice(0, -1).map((f, i) => (f + FRETS[i + 1]) / 2).filter((_, i) => [1, 3, 6, 8, 11].includes(i));
  for (let i = 0; i < n; i++) {
    const y = rnd(y0, y1), w = neckW(y), d = neckD(y);
    const front = rand() < 2 * w / (2 * w + Math.PI * 0.5 * (w + d));
    let p, nr, c;
    if (front) {
      const x = rnd(-w, w); p = [x, y, 0.001]; nr = [0, 0, 1];
      c = D.board; if (Math.abs(x) > w - 0.004) c = mix3(c, D.woodB, 0.6);
    } else {
      const ph = rand() * Math.PI; p = [w * Math.cos(ph), y, -d * Math.sin(ph)];
      nr = norm([Math.cos(ph) / w, 0, -Math.sin(ph) / d]);
      const gr = 0.5 + 0.5 * Math.sin(y * 60 + 4 * Math.sin(ph * 5));
      c = mix3(D.woodA, D.woodB, Math.pow(gr, 3) * 0.7);
      if (D.dots) for (const m of mid) if (Math.hypot((y - m) * 1.0, (ph - 0.32) * w) < 0.0055) c = [0.95, 0.93, 0.86];
    }
    for (const f of FRETS) if (Math.abs(y - f) < 0.0045) { c = D.fret; p = [p[0] + nr[0] * 0.003, p[1], p[2] + nr[2] * 0.003]; break; }
    put(PTS, at(D, p), jit(c), nr, rand(), front ? 0.55 : 0.85, D.obj, 0);
  }
  // nut
  addBox(D, [-0.058, yN - 0.007, 0], [0.058, yN + 0.005, 0.02], [0.92, 0.88, 0.78], 1200, 0.4);
}
function addBox(D, mn, mx, col, n, gloss) {
  const sx = mx[0] - mn[0], sy = mx[1] - mn[1], sz = mx[2] - mn[2];
  const areas = [sy * sz, sy * sz, sx * sz, sx * sz, sx * sy, sx * sy], tot = areas.reduce((a, b) => a + b);
  for (let i = 0; i < n; i++) {
    let r = rand() * tot, f = 0; while (f < 5 && r > areas[f]) { r -= areas[f]; f++; }
    const p = [rnd(mn[0], mx[0]), rnd(mn[1], mx[1]), rnd(mn[2], mx[2])], nr = [0, 0, 0], ax = f >> 1, hi = f & 1;
    p[ax] = hi ? mx[ax] : mn[ax]; nr[ax] = hi ? 1 : -1;
    put(PTS, at(D, p), jit(col), nr, rand(), gloss, D.obj, 0);
  }
}
function addBlob(D, c, r, col, n, gloss) {
  for (let i = 0; i < n; i++) {
    let d; do { d = [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)]; } while (Math.hypot(...d) > 1 || Math.hypot(...d) < 0.05);
    d = norm(d);
    put(PTS, at(D, [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]]), jit(col), norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]), rand(), gloss, D.obj, 0);
  }
}
function addCyl(D, a, dir, len, r0, r1, col, n, gloss) {
  const ax = norm(dir); let u = cross(ax, [0, 1, 0]); if (Math.hypot(...u) < 1e-3) u = cross(ax, [1, 0, 0]); u = norm(u); const v = cross(ax, u);
  for (let i = 0; i < n; i++) {
    const s = rand(), th = rnd(0, TAU), r = r0 + (r1 - r0) * s, ct = Math.cos(th), st = Math.sin(th);
    const nr = [u[0] * ct + v[0] * st, u[1] * ct + v[1] * st, u[2] * ct + v[2] * st];
    put(PTS, at(D, [a[0] + ax[0] * s * len + nr[0] * r, a[1] + ax[1] * s * len + nr[1] * r, a[2] + ax[2] * s * len + nr[2] * r]), jit(col), nr, rand(), gloss, D.obj, 0);
  }
}
function addHeadB(D, n) {
  const T = 0.038;
  for (let i = 0; i < n; i++) {
    const s = rand(), w = headHW(s), y = yN + s * Lh, r = rand();
    if (w < 0.004) continue;
    if (r < 0.45) { const x = rnd(-w, w); put(PTS, at(D, [x, y, 0.001]), jit(texHeadB(x, s * Lh), 0.9, 1.1), [0, 0, 1], rand(), 0.6, D.obj, 0); }
    else if (r < 0.8) { put(PTS, at(D, [rnd(-w, w), y, -T]), jit(D.woodA), [0, 0, -1], rand(), 0.7, D.obj, 0); }
    else {
      const sg = rand() < 0.5 ? -1 : 1, dw = (headHW(s + 0.01) - headHW(s - 0.01)) / (0.02 * Lh);
      put(PTS, at(D, [sg * w, y, rnd(-T, 0)]), jit(mix3(D.woodA, [0.1, 0.04, 0.02], 0.4)), norm([sg, -dw * sg * sg, 0]), rand(), 0.7, D.obj, 0);
    }
  }
  for (const py of [0.1, 0.2]) {
    addCyl(D, [0, yN + py, -T], [0, 0, -1], 0.08, 0.014, 0.017, [0.35, 0.11, 0.06], 1200, 0.8);
    addBlob(D, [0, yN + py, -T - 0.115], [0.036, 0.043, 0.028], [0.40, 0.13, 0.07], 2400, 0.9);
  }
}
function addStrings(D, pegYs, pegZ) {
  const col = [0.93, 0.91, 0.85];
  [-1, 1].forEach((sg, si) => {
    const P = [[sg * 0.004, 0.022, 0.012], [sg * 0.021, yBr, 0.049], [sg * 0.016, yN, 0.021], [sg * 0.012, yN + pegYs[si], pegZ]];
    for (let k = 0; k < 3; k++) {
      const a = P[k], b = P[k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = len * 1300 | 0;
      const vib = norm([sg * 0.35, 0, 1]).map(v => v * 0.0042);
      for (let j = 0; j < m; j++) {
        const u = rand(), p = lerp3(a, b, u);
        put(PTS, at(D, p), col, vib, rand(), k === 1 ? Math.sin(Math.PI * u) : 0, D.obj, 2);
      }
    }
  });
  addBox(D, [-0.085, yBr - 0.009, 0], [0.085, yBr + 0.007, 0.045], [0.24, 0.09, 0.05], 2600, 0.6);
  addBlob(D, [0, 0.016, 0.004], [0.016, 0.014, 0.012], [0.2, 0.08, 0.05], 400, 0.9);
}
function addFur(D, yT, pal, n, thread) {
  // the knot / thread wrapped around the neck
  const w = neckW(yT), d = neckD(yT);
  for (let i = 0; i < 900; i++) {
    const th = rnd(0, TAU), y = yT + rnd(-0.022, 0.022), sn = Math.sin(th);
    const p = sn > 0 ? [Math.cos(th) * w * 1.08, y, 0.004 + 0.006 * sn] : [Math.cos(th) * w * 1.1, y, sn * d * 1.1];
    put(PTS, at(D, p), jit(mix3(thread, [0.1, 0.1, 0.1], 0.2 * Math.sin(y * 900) ** 2)), norm([Math.cos(th), 0, sn]), rand(), 0.2, D.obj, 0);
  }
  // feathers grouped in clumps, each clump has its own direction, length and tone
  const clumps = [];
  for (let k = 0; k < 11; k++) {
    // loose bunch: most feathers fall to one side and downward, a few stick out the other way
    const th = rand() < 0.7 ? rnd(-1.3, 1.1) : rnd(1.8, 4.4);
    clumps.push({ th, dir: norm([Math.cos(th) * 1.5, rnd(-1.1, 0.25), Math.sin(th) * 0.8]), len: rnd(0.16, 0.46), col: pal[rand() * pal.length | 0], seed: rand() });
  }
  for (let i = 0; i < n; i++) {
    const C = clumps[rand() * clumps.length | 0], th = C.th + rnd(-0.35, 0.35);
    const start = [Math.cos(th) * w * 0.9, yT + rnd(-0.02, 0.02), -0.03 + Math.sin(th) * d * 0.7];
    let dir = norm([C.dir[0] + rnd(-.3, .3), C.dir[1] + rnd(-.3, .3), C.dir[2] + rnd(-.3, .3)]);
    const len = C.len * rnd(0.55, 1.1), segs = 6, seed = C.seed + rnd(0, 0.004);
    const cb = mix3(C.col, pal[rand() * pal.length | 0], rnd(0, 0.35)), ct = mix3(cb, [0.97, 0.92, 0.85], rnd(0.1, 0.5));
    let prev = start;
    for (let k = 1; k <= segs; k++) {
      dir = norm([dir[0] + rnd(-.18, .18), dir[1] - 0.2, dir[2] + rnd(-.18, .18)]);
      const next = [prev[0] + dir[0] * len / segs, prev[1] + dir[1] * len / segs, prev[2] + dir[2] * len / segs];
      const w0 = Math.pow((k - 1) / segs, 1.4), w1 = Math.pow(k / segs, 1.4);
      put(FUR, at(D, prev), mix3(cb, ct, (k - 1) / segs), Z3, seed, w0, D.obj, 1);
      put(FUR, at(D, next), mix3(cb, ct, k / segs), Z3, seed, w1, D.obj, 1);
      for (let f = 0; f < 2; f++) if (rand() < 0.75) {
        const u = rand(), q = lerp3(prev, next, u), j = 0.006;
        put(PTS, at(D, [q[0] + rnd(-j, j), q[1] + rnd(-j, j), q[2] + rnd(-j, j)]), jit(mix3(cb, ct, (k - 1 + u) / segs)), Z3, seed, w0 + (w1 - w0) * u, D.obj, 1);
      }
      prev = next;
    }
  }
}
function addConn(D, n) {   // faint "point-line" web behind the instrument
  const edge = y => y < Lb ? hw(y / Lb) : neckW(y);
  for (let i = 0; i < n; i++) {
    const y1 = rand() * (yN - 0.1), y2 = clamp(y1 + rnd(-0.06, 0.06), 0, yN), s1 = rand() < 0.5 ? -1 : 1, s2 = rand() < 0.7 ? -s1 : s1;
    const a = [s1 * edge(y1), y1, 0], b = [s2 * edge(y2), y2, 0];
    if (Math.abs(a[0] - b[0]) < 0.08) continue;
    const z = -dep(Math.min(y1, y2) / Lb) - rnd(0.12, 0.4), g = rnd(0.3, 0.9), col = [g, g * 0.95, g * 0.9];
    put(CONN, at(D, [a[0], a[1], z]), col, Z3, rand(), 0, D.obj, 3);
    put(CONN, at(D, [b[0], b[1], z]), col, Z3, rand(), 0, D.obj, 3);
  }
}
function addDrape(n) {   // the grey cloth backdrop from the photo
  const f = (x, y) => 0.13 * Math.sin(x * 2.3 + 0.8 * Math.sin(y * 0.9)) + 0.06 * Math.sin(x * 5.1 - y * 0.7 + 1.3) + 0.025 * Math.sin(x * 11 + y * 1.7) + 0.05 * Math.sin(y * 2.1 + x * 0.4);
  for (let i = 0; i < n; i++) {
    const x = rnd(-5.2, 5.2), y = rnd(-3.1, 3.1), e = 0.01;
    const fx = (f(x + e, y) - f(x - e, y)) / (2 * e), fy = (f(x, y + e) - f(x, y - e)) / (2 * e);
    const vig = 1 - 0.75 * smooth(1.2, 4.6, Math.hypot(x * 0.75, y * 0.9));
    const fiber = 0.85 + 0.3 * hash(Math.floor(x * 140) + Math.floor(y * 9) * 1000);
    const c = [0.36, 0.40, 0.46].map(v => v * vig * fiber * 0.5);
    put(PTS, [x, y, -1.75 + f(x, y)], jit(c, 0.93, 1.07), norm([-fx, -fy, 1]), rand(), 0.05, 2, 0);
  }
}

/* ---------- falling music notes (like snow) ---------- */
// each note = a glyph made of points; aPos = where it starts, aNrm = point offset inside the glyph,
// w = fall speed, seed = per-note phase. The shader makes it fall, drift, flutter and loop.
const NOTES = [];
function glyph(type) {
  const o = [];
  const head = (cx, cy, n) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), r = Math.sqrt(rand()); const x = 0.3 * r * Math.cos(a), y = 0.2 * r * Math.sin(a), k = -0.45; o.push([cx + x * Math.cos(k) - y * Math.sin(k), cy + x * Math.sin(k) + y * Math.cos(k), 0]); } };
  const line = (a, b, th, n) => { for (let i = 0; i < n; i++) { const u = rand(); o.push([a[0] + (b[0] - a[0]) * u + rnd(-th, th), a[1] + (b[1] - a[1]) * u + rnd(-th, th), 0]); } };
  const flag = (x, y, n) => { for (let i = 0; i < n; i++) { const u = rand(); const px = x + 0.32 * Math.sin(u * 2.2) * (1 - 0.2 * u), py = y - 0.62 * u; o.push([px + rnd(-0.035, 0.035), py + rnd(-0.035, 0.035), 0]); } };
  if (type === 0) { head(0, 0, 150); line([0.27, 0.06], [0.27, 1.05], 0.022, 70); flag(0.27, 1.05, 70); }                         // ♪
  else if (type === 1) { head(0, 0, 150); line([0.27, 0.06], [0.27, 1.05], 0.022, 80); }                                          // ♩
  else if (type === 2) { head(0, 0, 130); head(0.78, 0.18, 130); line([0.27, 0.06], [0.27, 1.05], 0.022, 70); line([1.05, 0.24], [1.05, 1.23], 0.022, 70); line([0.27, 1.05], [1.05, 1.23], 0.055, 110); }   // ♫
  else { head(0, 0, 130); head(0.78, 0.18, 130); line([0.27, 0.06], [0.27, 1.05], 0.022, 70); line([1.05, 0.24], [1.05, 1.23], 0.022, 70); line([0.27, 1.05], [1.05, 1.23], 0.05, 100); line([0.27, 0.8], [1.05, 0.98], 0.05, 100); } // ♬
  return o.map(q => [q[0] - 0.45, q[1] - 0.5, 0]);
}
function addNotes(nNotes, nFlakes) {
  const pal = [[1.0, 0.84, 0.5], [1.0, 0.92, 0.72], [0.98, 0.97, 1.0], [1.0, 0.72, 0.45], [0.85, 0.9, 1.0]];
  for (let i = 0; i < nNotes; i++) {
    const g = glyph(rand() * 4 | 0), seed = rand(), speed = rnd(0.16, 0.34);
    const P = [rnd(-3.2, 3.2), rnd(-2.7, 2.7), rnd(-1.3, 1.3)], c = pal[rand() * pal.length | 0];
    for (const q of g) put(NOTES, P, c.map(v => v * rnd(0.85, 1.1)), q, seed, speed, 2, 4);
  }
  for (let i = 0; i < nFlakes; i++) {   // tiny glittering snow between the notes
    const P = [rnd(-3.4, 3.4), rnd(-2.7, 2.7), rnd(-1.5, 1.5)], g = rnd(0.6, 1);
    put(NOTES, P, [g, g * 0.95, g * 0.85], Z3, rand(), rnd(0.12, 0.3), 2, 5);
  }
}

/* ---------- scene ---------- */
const DB = { cx: 0, y0: -1.76, obj: 1, staves: 11, woodA: [0.44, 0.15, 0.09], woodB: [0.26, 0.07, 0.04], strip: [0.86, 0.72, 0.5], board: [0.05, 0.045, 0.045], fret: [0.62, 0.56, 0.46], dots: true };
const FUR_B = [[0.80, 0.50, 0.28], [0.88, 0.66, 0.44], [0.60, 0.36, 0.20], [0.92, 0.84, 0.72]];

addDrape(nq(150000));
{
  const D = DB;
  addBowl(D, nq(180000));
  addTop(D, texTopB, nq(150000));
  addNeck(D, nq(55000));
  addHeadB(D, nq(24000));
  addStrings(D, [0.1, 0.2], 0.004);
  addConn(D, nq(2200));
  addFur(D, 2.84, FUR_B, SMALL ? 2400 : 3800, [0.55, 0.12, 0.08]);
}
addNotes(SMALL ? 60 : 95, SMALL ? 500 : 900);

/* ---------- GL ---------- */
const VS = `
attribute vec3 aPos, aCol, aNrm; attribute vec4 aSF;
uniform mat3 uR; uniform float uT, uF, uAsp, uPs, uAlpha, uBias;
uniform vec3 uC0, uC1; uniform vec2 uAng, uPan; uniform float uOff;
varying vec4 vC;
float notePhase(vec3 a, float w){ return mod(a.y - uT*w + 2.7, 5.4) - 2.7; }
vec3 spin(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z); }
void main(){
  float s = aSF.x, w = aSF.y, obj = aSF.z, kind = aSF.w;
  vec3 p = aPos, n = aNrm, col = aCol;
  float bright = 1.0, fade = 1.0;
  if (kind > 3.5) {                              // falling notes / snow
    float y = notePhase(aPos, w);
    fade = smoothstep(-2.7, -1.9, y) * (1.0 - smoothstep(1.9, 2.6, y));
    float sz = 0.07 + 0.08*fract(s*13.7);
    float a1 = 0.35*sin(uT*0.9 + s*20.0), a2 = 1.1*sin(uT*0.55 + s*11.0);
    vec2 o = n.xy * sz;
    o = vec2(cos(a1)*o.x - sin(a1)*o.y, sin(a1)*o.x + cos(a1)*o.y);
    p = vec3(aPos.x + 0.22*sin(uT*0.45 + s*30.0 + y*0.7), y, aPos.z + 0.1*sin(uT*0.3 + s*9.0)) + vec3(cos(a2)*o.x, o.y, sin(a2)*o.x);
    bright = 0.8 + 0.35*sin(uT*2.5 + s*60.0);
    if (kind > 4.5) bright = 0.5 + 0.6*pow(0.5 + 0.5*sin(uT*3.0 + s*80.0), 4.0);
  } else if (kind > 0.5 && kind < 1.5) {               // fur: each strand sways as one, tips the most
    vec3 sw = vec3(sin(uT*1.3 + s*40.0) + 0.6*sin(uT*0.71 + s*13.0),
                   0.45*sin(uT*1.9 + s*23.0),
                   cos(uT*1.1 + s*31.0) + 0.5*sin(uT*0.53 + s*7.0));
    p += w * (0.034*sw + vec3(0.03*sin(uT*0.6), 0.0, 0.02*sin(uT*0.45 + 1.0)));
  } else if (kind > 1.5 && kind < 2.5) {        // strings: plucked every few seconds, then ring out
    float ph = mod(uT + obj*1.9, 4.2);
    float amp = 0.2 + 1.2*exp(-ph*1.4);
    p += n * w * amp * sin(uT*53.0 + s*6.2832);
    bright = 0.85 + 0.4*amp*w;
  }
  p += 0.0016 * vec3(sin(uT*2.3 + s*90.0), cos(uT*2.9 + s*70.0), sin(uT*1.7 + s*50.0));   // grain shimmer
  if (obj < 1.5) {
    vec3 C = obj < 0.5 ? uC0 : uC1; float a = obj < 0.5 ? uAng.x : uAng.y;
    p = C + spin(p - C, a); n = spin(n, a);
  }
  vec3 q = uR * p;
  if (kind < 0.5) {
    vec3 L = normalize(vec3(-0.45, 0.55, 0.72));
    vec3 nn = uR * n; if (nn.z < 0.0) nn = -nn;
    float diff = max(dot(nn, L), 0.0);
    float spec = pow(max(dot(nn, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 38.0) * w;
    float rim = pow(1.0 - nn.z, 3.0) * 0.3;
    col = col * (0.30 + 0.85*diff + rim) + spec * vec3(1.0, 0.92, 0.82) * 0.7;
  } else if (kind < 1.5) {
    col *= 0.62 + 0.4*w;
  } else if (kind < 2.5 || kind > 3.5) {
    col *= bright;
  }
  float ww = 6.0 - q.z;
  gl_Position = vec4((q.x*uF/uAsp + (uPan.x + uOff)*ww), (q.y*uF + uPan.y*ww), (-q.z*0.15 - uBias)*ww, ww);
  gl_PointSize = uPs * 6.0 / ww;
  vC = vec4(min(col, vec3(1.0)), uAlpha * fade);
}`;
const FS = `precision mediump float; varying vec4 vC; void main(){ gl_FragColor = vC; }`;
function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
const prog = gl.createProgram();
gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(prog); gl.useProgram(prog);
const loc = {}; for (const n of ['aPos', 'aCol', 'aNrm', 'aSF']) loc[n] = gl.getAttribLocation(prog, n);
const U = {}; for (const n of ['uR', 'uT', 'uF', 'uAsp', 'uPs', 'uAlpha', 'uBias', 'uC0', 'uC1', 'uAng', 'uPan', 'uOff']) U[n] = gl.getUniformLocation(prog, n);

const STRIDE = 13;
function buf(arr) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return { b, n: arr.length / STRIDE }; }
const B = { pts: buf(PTS), fur: buf(FUR), conn: buf(CONN), notes: buf(NOTES) };
PTS.length = FUR.length = CONN.length = NOTES.length = 0;
function bind(o) {
  gl.bindBuffer(gl.ARRAY_BUFFER, o.b); const S = STRIDE * 4;
  gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, S, 0);
  gl.enableVertexAttribArray(loc.aCol); gl.vertexAttribPointer(loc.aCol, 3, gl.FLOAT, false, S, 12);
  gl.enableVertexAttribArray(loc.aNrm); gl.vertexAttribPointer(loc.aNrm, 3, gl.FLOAT, false, S, 24);
  gl.enableVertexAttribArray(loc.aSF); gl.vertexAttribPointer(loc.aSF, 4, gl.FLOAT, false, S, 36);
}

let W = 1, H = 1, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, SMALL ? 1.5 : 2);
  W = Math.max(1, cv.clientWidth); H = Math.max(1, cv.clientHeight);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  gl.viewport(0, 0, cv.width, cv.height);
}
resize();
if ('ResizeObserver' in window) new ResizeObserver(resize).observe(cv); else addEventListener('resize', resize);

/* the mouse leans the instrument; a sideways drag (or swipe) turns it; the page still scrolls on a phone */
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
let drag = null, spinOff = 0, spinVel = 0;
cv.addEventListener('pointerdown', e => { drag = e.clientX; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointercancel', () => { drag = null; });
addEventListener('pointermove', e => {
  const r = cv.getBoundingClientRect();
  if (e.pointerType === 'mouse') { mouse.tx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); mouse.ty = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1); }
  if (drag !== null) { const dx = e.clientX - drag; drag = e.clientX; spinVel = dx * 0.009; spinOff += spinVel; }
}, { passive: true });
const zoom = 1;
const still = matchMedia('(prefers-reduced-motion: reduce)');
let t = 0, last = performance.now(), visible = true, running = false, shown = false;
function wake() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frameLoop); } }
if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(cv);
document.addEventListener('visibilitychange', wake);

function frameLoop(now) {
  if (!visible || document.hidden) { running = false; return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!still.matches) t += dt;
  if (drag === null) { spinOff += spinVel; spinVel *= 0.94; }
  mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
  const ay = Math.sin(t * 0.23) * 0.08 + mouse.x * 0.25, ax = Math.sin(t * 0.17 + 1) * 0.04 + mouse.y * 0.14;
  const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
  const R = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];   // Rx * Ry, column-major
  const asp = cv.width / cv.height;
  gl.depthMask(true);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.uniformMatrix3fv(U.uR, false, R);
  gl.uniform1f(U.uT, t); gl.uniform1f(U.uAsp, asp);
  gl.uniform1f(U.uF, Math.min(6 / 2.08, 6 * asp / 1.62) * 0.86);   /* a little smaller than full screen: the top bar sits over the hero */
  gl.uniform2f(U.uPan, 0, W >= 768 ? -0.07 : -0.03);
  gl.uniform1f(U.uPs, Math.max(1.6, Math.min(cv.height, cv.width * 1.2) / 900 * 2.4) * (SMALL ? 1.45 : 1));
  gl.uniform1f(U.uOff, W >= 768 ? 0.34 : 0);   /* tablet and wider: the dombra to the right, the saying on the left */
  const spin = t * 0.32;
  gl.uniform3f(U.uC0, 0, 0, -0.14); gl.uniform3f(U.uC1, DB.cx, 0, -0.14);
  gl.uniform2f(U.uAng, 0, -spin + spinOff);

  gl.disable(gl.BLEND); gl.depthMask(true);
  gl.uniform1f(U.uAlpha, 1); gl.uniform1f(U.uBias, 0);
  bind(B.pts); gl.drawArrays(gl.POINTS, 0, B.pts.n);

  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  gl.uniform1f(U.uAlpha, 0.06);
  bind(B.conn); gl.drawArrays(gl.LINES, 0, B.conn.n);
  gl.uniform1f(U.uAlpha, 0.6); gl.uniform1f(U.uBias, 0.003);
  bind(B.fur); gl.drawArrays(gl.LINES, 0, B.fur.n);
  gl.uniform1f(U.uAlpha, 0.95); gl.uniform1f(U.uBias, 0);
  bind(B.notes); gl.drawArrays(gl.POINTS, 0, B.notes.n);
  if (!shown) { shown = true; cv.classList.add('is-on'); }
  requestAnimationFrame(frameLoop);
}
wake();
  }
  const go = () => { try { startDombra(); } catch (e) { /* the photograph stays */ } };
  if (document.readyState === 'complete') setTimeout(go, 60); else addEventListener('load', () => setTimeout(go, 60));
})();
