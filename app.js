(() => {
'use strict';

// ---------- utils ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
function fbm(x, y) { let s = 0, a = .5, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s; }
function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

// ---------- layout ----------
const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const editor = document.getElementById('editor');
const codeEl = document.getElementById('code');
const hint = document.getElementById('hint');

let W = 0, H = 0, DPR = 1, sceneH = 0;
let COLS = 0, ROWS = 0, cw = 0, ch = 0, FS = 0;
const ASPECT = cw => cw; // placeholder

function layout() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const aspect = vw / vh;
  if (aspect > 0.75) { H = vh; W = Math.min(vw, Math.round(vh * 0.6)); }
  else { W = vw; H = vh; }
  stage.style.width = W + 'px'; stage.style.height = H + 'px';
  DPR = Math.min(window.devicePixelRatio || 1, 3);

  const edW = W * 0.935, edX = (W - edW) / 2;
  const edH = Math.min(W * 0.64, H * 0.37);
  const edBottom = H - W * 0.03;
  const edTop = edBottom - edH;
  editor.style.left = edX + 'px'; editor.style.top = edTop + 'px';
  editor.style.width = edW + 'px'; editor.style.height = edH + 'px';
  const tb = editor.querySelector('.titlebar');
  const tbH = edH * 0.125;
  tb.style.height = tbH + 'px';
  const fs = edW * 0.0375;
  editor.style.fontSize = fs + 'px';
  const lh = (edH - tbH) / 10.6;
  codeEl.style.setProperty('--lh', lh + 'px');
  codeEl.style.fontSize = fs + 'px';
  codeEl.style.paddingTop = lh * 0.3 + 'px';
  codeEl.style.height = (edH - tbH) + 'px';

  sceneH = edTop - W * 0.02;
  canvas.style.width = W + 'px'; canvas.style.height = sceneH + 'px';
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(sceneH * DPR);

  COLS = 190;
  cw = W / COLS;
  ch = cw * 1.25;
  FS = ch * 1.0;
  ROWS = Math.ceil(sceneH / ch);
  buildAtlas();
  buildLandscape();
  buildStars();
  hint.style.top = (shoreY * ch * 0.62) + 'px';
}

// ---------- glyph atlas ----------
const GLYPHS = " .,:;'\"\`^*+xXoO0°|/\\-_=~<>()[]{}!ivYTVJLrjltf1abcdefghkmnpqsuwyz23456789#%&@ABCDEFGHKMNOPQRSUWZ?$";
const GIDX = {}; [...GLYPHS].forEach((g, i) => GIDX[g] = i);
const GI = (g) => GIDX[g] ?? 1;
const PAL = {
  white: '#fffaf0', cream: '#ffeccb', gold: '#ffd684', amber: '#ffb95c', orange: '#ff9e4d',
  pink: '#ff95c4', hotpink: '#ff6fb0', rose: '#ffb8d4', magenta: '#f280dc',
  blue: '#84c8ff', ice: '#c2e6ff', deepblue: '#5aa4ff', cyan: '#78ecf2', teal: '#66dcca',
  purple: '#c8a2ff', violet: '#b094ff', lavender: '#dccbff',
  yellow: '#ffe680', green: '#93f2a6', red: '#ff8080', peach: '#ffc8ac',
  mtn: '#c07a42', mtnDim: '#6e4326', pagoda: '#e08a36', pagodaLit: '#ffc070', star: '#8f86a8', mtnWarm: '#e8a060'
};
const PALKEYS = Object.keys(PAL);
const PIDX = {}; PALKEYS.forEach((k, i) => PIDX[k] = i);
const PALRGB = PALKEYS.map(k => hex(PAL[k]));
let atlas = null, AW = 0, AH = 0;

function buildAtlas() {
  AW = Math.ceil(cw * DPR) + 2; AH = Math.ceil(ch * DPR) + 2;
  atlas = document.createElement('canvas');
  atlas.width = AW * GLYPHS.length; atlas.height = AH * PALKEYS.length;
  const a = atlas.getContext('2d');
  a.textAlign = 'center'; a.textBaseline = 'middle';
  a.font = 'bold ' + (FS * DPR * 1.08).toFixed(2) + 'px "DejaVu Sans Mono", "Menlo", ui-monospace, monospace';
  PALKEYS.forEach((k, pi) => {
    a.fillStyle = PAL[k];
    for (let gi = 0; gi < GLYPHS.length; gi++) a.fillText(GLYPHS[gi], gi * AW + AW / 2, pi * AH + AH / 2 + DPR * 0.3);
  });
}

function glyph(gi, pi, c, r, alpha) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS || alpha <= 0.02) return;
  ctx.globalAlpha = alpha > 1 ? 1 : alpha;
  ctx.drawImage(atlas, gi * AW, pi * AH, AW, AH, c * cw, r * ch, cw + 0.5 / DPR, ch + 0.5 / DPR);
}

function nearestPal(col) {
  let best = 0, bd = 1e12;
  for (let k = 0; k < PALRGB.length; k++) {
    const p = PALRGB[k];
    const d = (p[0] - col[0]) ** 2 + (p[1] - col[1]) ** 2 + (p[2] - col[2]) ** 2;
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

// ---------- landscape ----------
let land = [];
let shoreY = 0, lakeTop = 0;

function prof(x, pts) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (x >= x0 && x <= x1) { const f = (x - x0) / (x1 - x0); const u = f * f * (3 - 2 * f); return lerp(y0, y1, u); }
  }
  return pts[pts.length - 1][1];
}
// ridge heights as fraction of scene rows (smaller = higher)
const FAR = [[0, .625], [.05, .60], [.10, .585], [.15, .60], [.20, .625], [.26, .615], [.32, .635], [.40, .65], [.46, .64], [.50, .675], [.56, .65], [.62, .625], [.68, .60], [.74, .575], [.80, .56], [.85, .585], [.90, .61], [.95, .595], [1, .575]];
const NEAR = [[0, .70], [.06, .685], [.12, .70], [.18, .72], [.25, .705], [.32, .73], [.40, .745], [.47, .735], [.52, .765], [.58, .745], [.65, .72], [.72, .70], [.78, .685], [.84, .71], [.90, .725], [.95, .71], [1, .70]];

function ridgeAt(pts, x, amp) {
  const base = prof(x, pts);
  const jag = (fbm(x * 14 + 1.3, 0.7) - .5) * amp + (fbm(x * 37 + 4, 2.1) - .5) * amp * 0.45;
  return base + jag;
}

const PAGODA = [
  "       |       ",
  "       |       ",
  "       |       ",
  "       |       ",
  "      _|_      ",
  "  __/^^^^^\\__  ".replace(/\^/g, '_'),
  " /___________\\ ",
  "   |: | | :|   ",
  "  _|__|_|__|_  ",
  " /___________\\ ",
  "   |: | | :|   ",
  "  _|__|_|__|_  ",
  " /___________\\ ",
  "   |: | | :|   ",
  "  _|__|_|__|_  ",
  " /___________\\ ",
  "   |: | | :|   ",
  "  _|__|_|__|_  ",
  " /___________\\ ",
  "    |_|_|_|    ",
];

function buildLandscape() {
  land = new Array(COLS * ROWS).fill(null);
  shoreY = Math.round(ROWS * 0.835);
  lakeTop = shoreY + 1;
  const far = new Float32Array(COLS), near = new Float32Array(COLS);
  for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) / COLS;
    far[c] = ridgeAt(FAR, x, 0.035) * ROWS;
    near[c] = ridgeAt(NEAR, x, 0.03) * ROWS;
  }
  const slopeOf = (arr, c) => (arr[Math.min(COLS - 1, c + 2)] - arr[Math.max(0, c - 2)]) / 4;
  for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) / COLS;
    // far range
    const ft = far[c], fs = slopeOf(far, c);
    for (let r = Math.floor(ft); r < shoreY; r++) {
      const depth = r - ft;
      const ridge = depth < 1.4;
      const tex = fbm(c * 0.16, r * 0.22);
      const gull = fbm(c * 0.07 + 3, r * 0.025);
      let shade = ridge ? 1.0 : (0.30 + 0.55 * tex) * (0.55 + 0.8 * gull) * Math.max(0.35, 1 - depth * 0.012);
      const h = hash2(c * 5 + 1, r * 3 + 2);
      let g;
      if (ridge) g = fs > 0.45 ? '\\' : fs < -0.45 ? '/' : (h < .5 ? '_' : '.');
      else if (h < 0.22) g = '.';
      else if (h < 0.36) g = ':';
      else if (h < 0.62) g = hash2(c, 3) < 0.5 ? '|' : (fs > 0.3 ? '\\' : fs < -0.3 ? '/' : '|');
      else if (h < 0.78) g = "'\"`"[Math.floor(hash2(c + 2, r) * 3)];
      else g = tex > .55 ? '#' : '+';
      if (!ridge && shade < 0.16) continue;
      land[r * COLS + c] = { gi: GI(g), shade, ridge, kind: 1, layer: 0 };
    }
    // near hills (in front), darker with tree-like vertical strokes
    const nt = near[c], ns = slopeOf(near, c);
    for (let r = Math.floor(nt); r < shoreY; r++) {
      const depth = r - nt;
      const ridge = depth < 1.3;
      const tex = fbm(c * 0.2 + 9, r * 0.2);
      let shade = ridge ? 0.8 : (0.22 + 0.5 * tex) * Math.max(0.4, 1 - depth * 0.01);
      const h = hash2(c * 7 + 4, r * 5 + 1);
      let g;
      if (ridge) g = ns > 0.45 ? '\\' : ns < -0.45 ? '/' : (h < .5 ? '_' : '.');
      else {
        // conifer trees: columns of ^ / | 
        const treeCol = hash2(Math.floor(c / 1), 91) ;
        if (h < 0.30) g = '|';
        else if (h < 0.42) g = '^';
        else if (h < 0.55) g = '.';
        else if (h < 0.66) g = ':';
        else if (h < 0.78) g = ns > 0.25 ? '\\' : ns < -0.25 ? '/' : 'i';
        else g = "',"[Math.floor(hash2(c, r + 8) * 2)];
      }
      land[r * COLS + c] = { gi: GI(g), shade, ridge, kind: 1, layer: 1 };
    }
  }
  // shoreline: distant town lights and banks
  for (let c = 0; c < COLS; c++) {
    const h = hash2(c, 77);
    land[shoreY * COLS + c] = { gi: GI(h < 0.3 ? '.' : h < 0.55 ? '-' : h < 0.7 ? ':' : '_'), shade: 0.5, ridge: false, kind: 3, warm: h > 0.7 };
    if (hash2(c, 78) < 0.16) land[(shoreY - 1) * COLS + c] = { gi: GI(hash2(c, 79) < .5 ? '|' : ':'), shade: 0.6, ridge: false, kind: 3, warm: true };
  }
  // pagoda on left hill
  const pc = Math.round(COLS * 0.115);
  const pBottom = shoreY - 5;
  const pw = 15;
  for (let i = 0; i < PAGODA.length; i++) {
    const r = pBottom - (PAGODA.length - 1 - i);
    const line = PAGODA[i];
    for (let j = 0; j < line.length; j++) {
      const g = line[j];
      if (g === ' ') continue;
      const c = pc - Math.floor(pw / 2) + j;
      if (c < 0 || c >= COLS || r < 0) continue;
      land[r * COLS + c] = { gi: GI(g), shade: 1, ridge: false, kind: 2 };
    }
  }
}

let stars = [];
function buildStars() {
  stars = [];
  const rnd = mulberry32(1234);
  const n = Math.round(COLS * ROWS * 0.006);
  for (let i = 0; i < n; i++) {
    const c = Math.floor(rnd() * COLS), r = Math.floor(rnd() * shoreY);
    if (land[r * COLS + c]) continue;
    stars.push({ c, r, b: 0.15 + rnd() * 0.5, tw: rnd() * 6.28, big: rnd() < 0.04 });
  }
}

// ---------- fireworks ----------
const SHOW_LEN = 12.0;
const CYCLE = SHOW_LEN + 1.2;
let sparks = [];
let rockets = [];
let flashes = [];
let lights = [];
let userShells = [];

function pick(arr, rnd) { return arr[Math.floor(rnd() * arr.length)]; }

const SHELLS = [
  { launch: 0.0, burst: 0.72, x: 0.31, y: 0.36, type: 'peony', size: 0.12, colors: ['pink', 'rose', 'peach'], inner: null },
  { launch: 0.85, burst: 1.5, x: 0.53, y: 0.15, type: 'peony', size: 0.065, colors: ['cream', 'gold'], inner: null },
  { launch: 0.75, burst: 1.55, x: 0.33, y: 0.33, type: 'chrys', size: 0.34, colors: ['pink', 'rose', 'peach', 'hotpink'], inner: ['blue', 'cyan', 'purple', 'pink', 'lavender', 'teal', 'yellow'], innerN: 7 },
  { launch: 0.95, burst: 1.7, x: 0.70, y: 0.30, type: 'chrys', size: 0.33, colors: ['cream', 'gold', 'white', 'peach'], inner: ['pink', 'hotpink', 'gold', 'yellow', 'peach', 'rose'], innerN: 6 },
  { launch: 2.9, burst: 3.55, x: 0.52, y: 0.31, type: 'blue', size: 0.40, colors: ['blue', 'ice', 'deepblue', 'lavender'], inner: ['ice', 'blue', 'cyan', 'lavender'], innerN: 6 },
  { launch: 3.0, burst: 3.65, x: 0.12, y: 0.27, type: 'chrys', size: 0.20, colors: ['amber', 'gold', 'orange'], inner: null },
  { launch: 3.3, burst: 3.95, x: 0.87, y: 0.33, type: 'chrys', size: 0.23, colors: ['pink', 'hotpink', 'magenta'], inner: null },
  { launch: 4.9, burst: 5.55, x: 0.17, y: 0.40, type: 'peony', size: 0.16, colors: ['peach', 'pink', 'rose'], inner: null },
  { launch: 5.3, burst: 5.95, x: 0.50, y: 0.27, type: 'chrys', size: 0.24, colors: ['white', 'cream', 'lavender'], inner: null },
  { launch: 5.6, burst: 6.25, x: 0.83, y: 0.38, type: 'chrys', size: 0.20, colors: ['gold', 'amber', 'yellow'], inner: null },
  { launch: 6.5, burst: 7.25, x: 0.50, y: 0.33, type: 'finale', size: 0.50, colors: ['cream', 'white', 'gold', 'peach'], inner: ['pink', 'cyan', 'purple', 'yellow', 'blue', 'hotpink', 'teal', 'lavender', 'green', 'rose'], innerN: 11 },
];

function launchRocket(s) {
  rockets.push({ x0: s.x, x: s.x, y0: 0.84, y1: s.y, t0: s.launch, t1: s.burst });
}

// geometry helpers: work in "square" units where 1 unit = 1 column width.
// row coordinate in square units = r * ch / cw
const RC = () => ch / cw;

function burstShell(s, t, rnd) {
  const cx = s.x * COLS, cy = s.y * ROWS;
  const R = s.size * COLS;
  const k = cw / ch;
  const willow = s.type === 'finale';
  const life = s.type === 'peony' ? 2.0 : willow ? 4.6 : 2.9;
  const n = Math.round(R * (s.type === 'blue' ? 6.2 : 5.6));
  const drag = 1.35;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.1;
    const dist = R * (0.72 + rnd() * 0.32);
    const sp = dist * drag; // approx travel distance = sp/drag
    sparks.push({
      x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * k,
      born: t, life: life * (0.82 + rnd() * 0.3), color: pick(s.colors, rnd), kind: 'ray', ox: cx, oy: cy,
      hist: [], drag, willow, seed: rnd(), R
    });
  }
  if (s.inner) {
    const kk = s.innerN || 5;
    for (let j = 0; j < kk; j++) {
      const a = (j / kk) * Math.PI * 2 + rnd() * 0.6;
      const d = R * (0.10 + rnd() * 0.27);
      const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * k;
      const col = s.inner[j % s.inner.length];
      const m = Math.round(R * 1.1);
      const pr = R * (0.15 + rnd() * 0.06);
      for (let i = 0; i < m; i++) {
        const b = rnd() * Math.PI * 2;
        const rr = 0.35 + Math.sqrt(rnd()) * 0.65;
        const sp = pr * rr * 1.8;
        sparks.push({
          x: px, y: py, vx: Math.cos(b) * sp, vy: Math.sin(b) * sp * k,
          born: t + 0.1 + rnd() * 0.12, life: life * 0.72 * (0.8 + rnd() * 0.3), color: col, kind: 'dot',
          hist: [], drag: 1.8, willow, seed: rnd(), R
        });
      }
    }
  }
  if (s.type === 'blue') {
    for (let i = 0; i < R * 1.6; i++) {
      const b = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * R * 0.62;
      const sp = rr * 1.5;
      sparks.push({ x: cx, y: cy, vx: Math.cos(b) * sp, vy: Math.sin(b) * sp * k, born: t + rnd() * 0.2, life: 2.4 + rnd(), color: pick(['ice', 'blue', 'lavender', 'cyan'], rnd), kind: 'dot', hist: [], drag: 1.5, willow: false, seed: rnd(), R });
    }
  }
  flashes.push({ x: cx, y: cy, r: R, colors: s.colors, born: t, life: life, willow, shell: s, seed: rnd() * 1000 });
}

function stepSparks(t, dt) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    if (t < p.born) continue;
    const age = t - p.born;
    if (age > p.life) { sparks.splice(i, 1); continue; }
    const dr = Math.exp(-p.drag * dt);
    p.vx *= dr; p.vy *= dr;
    // gravity grows with age; willow shells droop strongly late
    let g = 0.006 * ROWS * Math.min(age, 2.5);
    if (p.willow) g = ROWS * (0.01 * age + 0.05 * Math.max(0, age - 1.4) ** 1.5);
    p.vy += g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.hist.push(p.x, p.y, p.vx, p.vy);
    const maxH = p.kind === 'ray' ? 400 : 10;
    if (p.hist.length > maxH * 4) p.hist.splice(0, p.hist.length - maxH * 4);
  }
}

// ---------- rendering ----------
const glowCv = document.createElement('canvas');
const glowCtx = glowCv.getContext('2d');

function dirGlyph(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy) * (ch / cw);
  if (ay > ax * 2.0) return GI('|');
  if (ax > ay * 2.0) return GI('-');
  return dx * dy > 0 ? GI('\\') : GI('/');
}

function drawSparks(t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const k = cw / ch;
  for (const f of flashes) {
    const age = t - f.born;
    if (age < 0 || age > f.life + 0.6) continue;
    const s = f.shell;
    const life = f.life;
    const fade = clamp(1 - Math.pow(age / (life + 0.4), 2.4), 0, 1);
    // expansion: fast then slow
    const grow = 1 - Math.exp(-age * 2.6);
    const R = f.r * (0.18 + 0.82 * grow);
    const droop = f.willow ? Math.max(0, age - 1.0) ** 1.7 * 16 : age * age * 0.9;
    const n = Math.round(f.r * (s.type === 'peony' ? 4.2 : 6.4));
    const rnd = mulberry32(Math.floor(f.seed * 1000) + 7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.05;
      const len = 0.78 + rnd() * 0.24;
      const Rout = R * len;
      const tail = s.type === 'peony' ? 0.55 : 0.62;
      const Rin = Rout * (1 - tail);
      const steps = Math.max(2, Math.round((Rout - Rin) * 1.6));
      const col = s.colors[Math.floor(rnd() * s.colors.length)];
      const pi = PIDX[col];
      const seed = rnd();
      for (let q = 0; q <= steps; q++) {
        const rr = lerp(Rin, Rout, q / steps);
        const x = f.x + Math.cos(a) * rr;
        const y = f.y + Math.sin(a) * rr * k + droop * Math.pow(rr / Math.max(1, Rout), 1.3) * (f.willow ? 1.0 : 0.35);
        const c = Math.round(x), r = Math.round(y);
        const tp = q / steps;
        const hh = hash2(i * 13 + q, Math.floor(f.seed));
        let g;
        if (tp > 0.9) g = seed < 0.5 ? '*' : '+';
        else if (hh < 0.35) g = '*';
        else if (hh < 0.62) g = ':';
        else if (hh < 0.8) g = '.';
        else g = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? '-' : '|';
        const al = fade * (0.75 + 0.45 * tp);
        glyph(GI(g), pi, c, r, al);
        if (tp > 0.35) glyph(GI(g), pi, c, r, al * 0.7);
      }
      // bright tip
      const hx = Math.round(f.x + Math.cos(a) * Rout);
      const hy = Math.round(f.y + Math.sin(a) * Rout * k + droop * (f.willow ? 1.0 : 0.35));
      glyph(GI(seed < 0.6 ? '*' : '+'), pi, hx, hy, Math.min(1, fade * 1.2));
      glyph(GI('*'), PIDX.white, hx, hy, fade * 0.95);
      glyph(GI('*'), PIDX.white, hx, hy, fade * 0.6);
    }
    // inner colored clusters
    if (s.inner) {
      const kk = s.innerN || 5;
      const ir = mulberry32(Math.floor(f.seed * 777) + 3);
      const spread = clamp(age / 0.7, 0.25, 1);
      for (let j = 0; j < kk; j++) {
        const a = (j / kk) * Math.PI * 2 + ir() * 0.5;
        const d = R * (0.16 + ir() * 0.30) * spread;
        const px = f.x + Math.cos(a) * d;
        const py = f.y + Math.sin(a) * d * k + droop * 0.15;
        const col = s.inner[j % s.inner.length];
        const pr = f.r * (0.20 + ir() * 0.07) * (0.6 + 0.4 * spread);
        const m = Math.round(pr * 26);
        for (let q = 0; q < m; q++) {
          const b = ir() * Math.PI * 2;
          const rad = Math.sqrt(ir()) * pr;
          const c = Math.round(px + Math.cos(b) * rad);
          const r = Math.round(py + Math.sin(b) * rad * k);
          const g = ir() < 0.45 ? '*' : ir() < 0.7 ? 'o' : ir() < 0.88 ? '+' : ':';
          glyph(GI(g), PIDX[col], c, r, fade * 1);
          glyph(GI(g), PIDX[col], c, r, fade * 0.6);
        }
      }
    }
    if (s.type === 'blue') {
      const ir = mulberry32(Math.floor(f.seed * 333) + 9);
      const m = Math.round(f.r * 3.2);
      for (let q = 0; q < m; q++) {
        const b = ir() * Math.PI * 2;
        const rad = Math.sqrt(ir()) * R * 0.55;
        const c = Math.round(f.x + Math.cos(b) * rad);
        const r = Math.round(f.y + Math.sin(b) * rad * k);
        glyph(GI(ir() < 0.5 ? '*' : ':'), PIDX[pick(['ice', 'blue', 'lavender', 'cyan'], ir)], c, r, fade * 0.9);
      }
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function dirGlyphChar(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy) * (ch / cw);
  if (ay > ax * 2.0) return '|';
  if (ax > ay * 2.0) return '-';
  return dx * dy > 0 ? '\\' : '/';
}



function drawRockets(t) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const rk = rockets[i];
    if (t >= rk.t1) { rockets.splice(i, 1); continue; }
    if (t < rk.t0) continue;
    const f = (t - rk.t0) / (rk.t1 - rk.t0);
    const e = 1 - Math.pow(1 - f, 1.6);
    const y = lerp(rk.y0, rk.y1, e) * ROWS;
    const x = lerp(rk.x0, rk.x, e) * COLS;
    const c = Math.round(x);
    for (let k = 1; k < 16; k++) {
      const yy = y + k * 0.9;
      if (yy / ROWS > 0.845) break;
      glyph(GI(k % 3 === 0 ? ':' : '.'), PIDX.gold, c, Math.round(yy), 0.8 * (1 - k / 16));
    }
    glyph(GI('|'), PIDX.white, c, Math.round(y), 1);
    glyph(GI('*'), PIDX.cream, c, Math.round(y) - 1, 0.9);
  }
}

function computeLights(t) {
  lights = [];
  for (const f of flashes) {
    const age = t - f.born;
    if (age < 0 || age > f.life) continue;
    const i = clamp(1 - Math.pow(age / f.life, 1.6), 0, 1) * (age < 0.12 ? age / 0.12 : 1);
    lights.push({ x: f.x, y: f.y, r: f.r, color: hex(PAL[f.colors[0]]), i: i * (0.55 + f.r / COLS * 2.4) });
  }
}

function lightAt(c, r) {
  let rr = 0, gg = 0, bb = 0, tot = 0;
  for (const L of lights) {
    const dx = (c - L.x) / COLS, dy = (r - L.y) / COLS * 1.0;
    const d = Math.sqrt(dx * dx + dy * dy);
    const w = L.i / (1 + d * d * 7);
    rr += L.color[0] * w; gg += L.color[1] * w; bb += L.color[2] * w; tot += w;
  }
  return { rr, gg, bb, tot };
}

function drawSmoke(t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of flashes) {
    const age = t - f.born;
    if (age < 0 || age > f.life * 1.25) continue;
    const a = clamp(1 - age / (f.life * 1.25), 0, 1) * 0.20;
    const x = f.x * cw, y = f.y * ch;
    const rad = f.r * cw * (1.25 + age * 0.12);
    const col = hex(PAL[f.colors[0]]);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, 'rgba(' + col.join(',') + ',' + a + ')');
    g.addColorStop(1, 'rgba(' + col.join(',') + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  ctx.restore();
}

function drawLandscape(t) {
  for (const s of stars) {
    const a = s.b * (0.65 + 0.35 * Math.sin(t * 2 + s.tw));
    glyph(GI(s.big ? '+' : '.'), PIDX.star, s.c, s.r, a);
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const L = land[r * COLS + c];
      if (!L) continue;
      if (L.kind === 2) {
        const lt = lightAt(c, r);
        glyph(L.gi, lt.tot > 0.3 ? PIDX.pagodaLit : PIDX.pagoda, c, r, clamp(0.95 + lt.tot * 0.3, 0, 1));
        continue;
      }
      if (L.kind === 3) {
        glyph(L.gi, L.warm ? PIDX.amber : PIDX.mtn, c, r, L.warm ? 0.8 : 0.55);
        continue;
      }
      glyph(L.gi, L.layer === 1 ? PIDX.mtnDim : (L.ridge ? PIDX.mtn : PIDX.mtnDim), c, r, clamp(0.25 + L.shade * (L.layer === 1 ? 0.55 : 0.8), 0, 1));
    }
  }
}

function drawMountainLight() {
  if (!lights.length) return;
  for (let r = 0; r < shoreY; r++) {
    for (let c = 0; c < COLS; c++) {
      const L = land[r * COLS + c];
      if (!L || L.kind === 2) continue;
      const lt = lightAt(c, r);
      if (lt.tot < 0.025) continue;
      const best = nearestPal([lt.rr / lt.tot, lt.gg / lt.tot, lt.bb / lt.tot]);
      const a = clamp(lt.tot * (L.ridge ? 2.4 : 1.7) * Math.min(1.4, L.shade + 0.25), 0, 1);
      glyph(L.gi, best, c, r, a);
      if (a > 0.45) glyph(L.gi, best, c, r, (a - 0.45) * 0.9);
    }
  }
}

// lake reflection from rendered pixels
function drawLake(t) {
  const lh = ROWS - lakeTop;
  if (lh <= 0) return;
  const shorePx = Math.round(shoreY * ch * DPR);
  const img = ctx.getImageData(0, 0, canvas.width, Math.min(canvas.height, shorePx + 2));
  const data = img.data, iw = img.width;
  const sample = (x, y) => {
    x = clamp(Math.round(x), 0, iw - 1); y = clamp(Math.round(y), 0, img.height - 1);
    const o = (y * iw + x) * 4;
    return [data[o], data[o + 1], data[o + 2]];
  };
  const tick = Math.floor(t * 7);
  for (let r = lakeTop; r < ROWS; r++) {
    const d = r - lakeTop;
    const srcR = shoreY - 3 - d * 2.1;
    const sy = (srcR + 0.5) * ch * DPR;
    const depthFade = 1 - d / (lh + 4) * 0.45;
    // horizontal streak segments
    for (let c = 0; c < COLS; c++) {
      const seg = Math.floor((c + (r % 2) * 2) / 3);
      const hs = hash2(seg * 3 + 1, r * 7 + tick);
      const h = hash2(c, r * 3 + tick);
      // faint water texture
      if (h < 0.16) glyph(GI(h < 0.06 ? '.' : '-'), PIDX.mtnDim, c, r, 0.35);
      const sx = (c + 0.5) * cw * DPR;
      let rr = 0, gg = 0, bb = 0;
      for (let q = -2; q <= 2; q++) {
        const sm = sample(sx, sy + q * ch * DPR * 0.6);
        rr += sm[0]; gg += sm[1]; bb += sm[2];
      }
      rr /= 5; gg /= 5; bb /= 5;
      const lum = Math.max(rr, gg, bb);
      if (lum > 8 && hs < 0.92) {
        const m = 255 / lum;
        const best = nearestPal([rr * m, gg * m, bb * m]);
        const pos = (c + (r % 2) * 2) % 3;
        const g = hs < 0.25 ? (pos === 1 ? '-' : '.') : hs < 0.5 ? '-' : hs < 0.7 ? '=' : ':';
        const a = clamp((lum - 4) / 45, 0, 1) * depthFade * (0.7 + 0.3 * hs);
        glyph(GI(g), best, c, r, a);
        if (lum > 60 && hs > 0.5) glyph(GI(hs > 0.75 ? '=' : '-'), PIDX.white, c, r, a * 0.55);
      }
    }
  }
}

function render(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#030204';
  ctx.fillRect(0, 0, W, sceneH);
  const skyG = ctx.createLinearGradient(0, shoreY * ch * 0.5, 0, shoreY * ch);
  skyG.addColorStop(0, 'rgba(10,14,40,0)');
  skyG.addColorStop(1, 'rgba(40,22,30,0.35)');
  ctx.fillStyle = skyG; ctx.fillRect(0, shoreY * ch * 0.5, W, shoreY * ch * 0.5);

  computeLights(t);
  drawSmoke(t);
  drawLandscape(t);
  drawMountainLight();
  drawRockets(t);
  drawSparks(t);
  drawLake(t);
  ctx.globalAlpha = 1;

  if (glowCv.width !== canvas.width || glowCv.height !== canvas.height) { glowCv.width = canvas.width; glowCv.height = canvas.height; }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  glowCtx.setTransform(1, 0, 0, 1, 0, 0);
  glowCtx.filter = 'blur(' + (1.6 * DPR).toFixed(1) + 'px)';
  glowCtx.clearRect(0, 0, glowCv.width, glowCv.height);
  glowCtx.drawImage(canvas, 0, 0);
  glowCtx.filter = 'none';
  ctx.globalAlpha = 0.42;
  ctx.drawImage(glowCv, 0, 0);
  glowCtx.filter = 'blur(' + (6 * DPR).toFixed(1) + 'px)';
  glowCtx.clearRect(0, 0, glowCv.width, glowCv.height);
  glowCtx.drawImage(canvas, 0, 0);
  glowCtx.filter = 'none';
  ctx.globalAlpha = 0.14;
  ctx.drawImage(glowCv, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// ---------- timeline ----------
let startTime = performance.now();
let simT = 0;
let launched = new Set();
let burstDone = new Set();
let rndShow = mulberry32(99);

function resetShow() {
  sparks = []; rockets = []; flashes = []; lights = []; userShells = [];
  launched = new Set(); burstDone = new Set();
  rndShow = mulberry32(99);
  simT = 0;
  startTime = performance.now();
  lastTyped = -1;
  hint.classList.remove('hide');
}

function updateShow(t, dt) {
  const tt = t % CYCLE;
  SHELLS.forEach((s, i) => {
    if (tt >= s.launch && !launched.has(i)) { launched.add(i); launchRocket(s); }
    if (tt >= s.burst && !burstDone.has(i)) { burstDone.add(i); burstShell(s, tt, rndShow); }
  });
  for (let i = userShells.length - 1; i >= 0; i--) {
    const s = userShells[i];
    if (t >= s.launch && !s.launched) { s.launched = true; launchRocket(s); }
    if (t >= s.burst && !s.burstDone) { s.burstDone = true; burstShell(s, t, rndShow); userShells.splice(i, 1); }
  }
  stepSparks(t, dt);
  return tt;
}

// ---------- code editor typing ----------
const CODE = [
  [12, [['FPS', 'c'], [' = ', 'p'], ['60', 'n']]],
  [13, [['TAIL', 'c'], [' = ', 'p'], ['2.8', 'n']]],
  [14, []],
  [15, []],
  [16, [['def', 'k'], [' ', 'v'], ['hanabi', 'f'], ['(', 'p'], ['t', 'v'], ['):', 'p']]],
  [17, [['    ', 'v'], ['sky', 'v'], [' = ', 'p'], ['NightSky', 'f'], ['(', 'p'], ['t', 'v'], [')', 'p']]],
  [18, [['    ', 'v'], ['sky', 'v'], ['.', 'p'], ['launch', 'f'], ['(', 'p'], ['SHOW', 'c'], [')', 'p']]],
  [19, [['    ', 'v'], ['for', 'k'], [' ', 'v'], ['shell', 'v'], [' ', 'v'], ['in', 'k'], [' ', 'v'], ['SHOW', 'c'], [':', 'p']]],
  [20, [['        ', 'v'], ['age', 'v'], [' = ', 'p'], ['t', 'v'], [' - ', 'p'], ['shell', 'v'], ['.', 'p'], ['time', 'v']]],
  [21, [['        ', 'v'], ['if', 'k'], [' ', 'v'], ['0', 'n'], [' <= ', 'p'], ['age', 'v'], [' < ', 'p'], ['shell', 'v'], ['.', 'p'], ['life', 'v'], [' + ', 'p'], ['TAIL', 'c'], [':', 'p']]],
  [22, [['            ', 'v'], ['sky', 'v'], ['.', 'p'], ['burst', 'f'], ['(', 'p'], ['shell', 'v'], [', ', 'p'], ['age', 'v'], [')', 'p']]],
  [23, [['            ', 'v'], ['sky', 'v'], ['.', 'p'], ['split', 'f'], ['(', 'p'], ['shell', 'v'], [', ', 'p'], ['age', 'v'], [')', 'p']]],
  [24, [['    ', 'v'], ['light', 'v'], [' = ', 'p'], ['sky', 'v'], ['.', 'p'], ['light', 'f'], ['()', 'p']]],
  [25, [['    ', 'v'], ['peaks', 'v'], [' = ', 'p'], ['mountains', 'f'], ['(', 'p'], ['t', 'v'], [', ', 'p'], ['light', 'v'], [')', 'p']]],
  [26, [['    ', 'v'], ['sky', 'v'], ['.', 'p'], ['lake', 'f'], ['(', 'p'], ['SHORE', 'c'], [', ', 'p'], ['light', 'v'], [', ', 'p'], ['t', 'v'], [')', 'p']]],
  [27, [['    ', 'v'], ['return', 'k'], [' ', 'v'], ['sky', 'v'], ['.', 'p'], ['expose', 'f'], ['()', 'p'], [', ', 'p'], ['peaks', 'v'], [', ', 'p'], ['light', 'v']]],
];
const lineLens = CODE.map(([n, toks]) => toks.reduce((s, tk) => s + tk[0].length, 0));
let startChars = 0;
for (let i = 0; i <= 4; i++) startChars += lineLens[i] + 1;
const totalChars = lineLens.reduce((s, l) => s + l + 1, 0);
let lastTyped = -1;
let lastScrollKey = '';

function renderCode(t) {
  const tt = t % CYCLE;
  const prog = clamp((tt - 0.3) / 10.6, 0, 1);
  const typed = Math.round(startChars + (totalChars - startChars) * prog);
  if (typed === lastTyped) return;
  lastTyped = typed;
  let remaining = typed;
  const rows = [];
  for (let i = 0; i < CODE.length; i++) {
    const [num, toks] = CODE[i];
    const len = lineLens[i];
    if (remaining < 0) break;
    const take = Math.min(len, remaining);
    let html = '', left = take;
    for (const [txt, cls] of toks) {
      if (left <= 0) break;
      const part = txt.slice(0, left);
      html += '<span class="' + cls + '">' + part.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</span>';
      left -= part.length;
    }
    const isCursor = remaining <= len;
    if (isCursor) html += '<span class="caret"></span>';
    rows.push('<div class="ln"><span class="no">' + num + '</span><span class="tx">' + html + '</span></div>');
    remaining -= len + 1;
    if (isCursor) break;
  }
  const lh = parseFloat(getComputedStyle(codeEl).getPropertyValue('--lh')) || 20;
  const visible = Math.floor((codeEl.clientHeight - lh * 0.3) / lh);
  const scroll = Math.max(0, rows.length - visible);
  codeEl.innerHTML = '<div style="transform:translateY(' + (-scroll * lh) + 'px)">' + rows.join('') + '</div>';
}

// ---------- interaction ----------
document.getElementById('replay').addEventListener('click', (e) => { e.stopPropagation(); resetShow(); });
canvas.addEventListener('pointerdown', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) / W;
  const y = (ev.clientY - rect.top) / sceneH;
  if (y > 0.66) return;
  hint.classList.add('hide');
  const palette = [['pink', 'rose', 'hotpink'], ['gold', 'cream', 'amber'], ['blue', 'ice', 'lavender'], ['white', 'cream', 'gold'], ['cyan', 'teal', 'blue'], ['purple', 'violet', 'pink']];
  const cols = palette[Math.floor(Math.random() * palette.length)];
  const inner = Math.random() < 0.5 ? ['pink', 'cyan', 'yellow', 'purple', 'blue', 'green'] : null;
  const now = simT;
  userShells.push({ launch: now, burst: now + 0.7, x: clamp(x, 0.1, 0.9), y: clamp(y, 0.1, 0.5), type: 'chrys', size: 0.2 + Math.random() * 0.12, colors: cols, inner, innerN: 6 });
});

// ---------- main loop ----------
let lastNow = performance.now();
let paused = false;
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (paused) { lastNow = now; requestAnimationFrame(frame); return; }
  simT = (now - startTime) / 1000;
  if (simT >= CYCLE) { resetShow(); simT = 0; }
  const tt = updateShow(simT, dt);
  render(tt);
  renderCode(tt);
  if (simT > 2.2) hint.classList.add('hide');
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => { layout(); lastTyped = -1; });
layout();
requestAnimationFrame(frame);

window.__hanabi = { t() { return simT; }, sample() { return JSON.stringify(sparks.filter((p,i)=>i%60==0).map(p => [p.kind, +p.x.toFixed(1), +p.y.toFixed(1), +p.vx.toFixed(1), +p.vy.toFixed(1), +p.born.toFixed(2), p.hist.length/4])); }, info() { return JSON.stringify({ sparks: sparks.length, flashes: flashes.length, lights: lights.length, COLS, ROWS, shoreY, lakeTop, cw, ch, sceneH, rockets: rockets.length }); },
  seek(t) {
    paused = true;
    startTime = performance.now() - t * 1000; simT = t;
    sparks = []; rockets = []; flashes = []; launched = new Set(); burstDone = new Set(); rndShow = mulberry32(99);
    let s = 0; const step = 1 / 60;
    while (s < t - 1e-6) { const d = Math.min(step, t - s); s += d; updateShow(s, d); }
    const tt = t % CYCLE;
    render(tt); lastTyped = -1; renderCode(tt);
  }
};
})();
