/* The background: Rome in the summer sun, drawn at about arcade resolution (some 480 pixels
   across) and scaled up. The Colosseum as it stands today, forum columns, umbrella pines, a
   street of sampietrini, crates of
   LP, MIP and B&B, and a signpost whose boards are the links to the profiles. Clouds drift,
   now and then a small plane crosses.
   On load the three layers scroll in at different speeds, like the first screen of a stage.
   Nothing is ever drawn higher than the bottom of the text above it.
   Seeded by today's date. main.js drives it through Sky.start / stop / refit. */
(() => {
const P = {
  sky: [[0, '#3d6c96'], [0.2, '#4c7ba3'], [0.36, '#5f8bae'], [0.5, '#769cb9'], [0.62, '#8faec2'],
        [0.72, '#a9bfc6'], [0.8, '#c4cdc3'], [0.88, '#dbd5b9'], [0.95, '#e9dbb0']],
  sun: '#fff8de', halo: '#f1ead2',
  cloud: ['#fbf8ee', '#e6e4d8', '#c9cbc3', '#aab0ae'],
  hill: ['#a9b8b0', '#97a8a2', '#c0ccc1', '#8a9c98'],
  stone: { hi: '#efe0ba', lt: '#dcc79a', md: '#c3aa79', sh: '#9b8258', dk: '#6a573b', dd: '#45382a' },
  warm: { hi: '#efd6a6', lt: '#dbbb88', md: '#c29c6a', sh: '#9c784f', dk: '#6a4f35', dd: '#45382a' },
  setts: { hi: '#aca494', lt: '#8f897d', md: '#7b756a', sh: '#625d55', gr: '#454139' },
  wood: { o: '#3a2814', f: '#a8733a', h: '#c99357', s: '#7d5428', t: '#3a2814', pale: '#dcb67a' },
  pine: { l: '#6e7c3a', h: '#56662f', c: '#3c4a22', s: '#283216', t: '#6b4528', to: '#2e1f12' },
  grass: ['#7d7a3c', '#9b9548', '#5e5c2c'],
  plane: '#4f565c',
};
const DARKER = { hi: 'lt', lt: 'md', md: 'sh', sh: 'dk', dk: 'dd', dd: 'dd' };
const BAYER = [[0, 2], [3, 1]];
/* a 3x5 stencil for crates and signs */
const F3 = {
  A: '.#.|#.#|###|#.#|#.#', B: '##.|#.#|##.|#.#|##.', C: '.##|#..|#..|#..|.##', D: '##.|#.#|#.#|#.#|##.',
  E: '###|#..|##.|#..|###', G: '.##|#..|#.#|#.#|.##', H: '#.#|#.#|###|#.#|#.#', I: '#|#|#|#|#',
  K: '#.#|#.#|##.|#.#|#.#', L: '#..|#..|#..|#..|###', M: '#...#|##.##|#.#.#|#...#|#...#', N: '#..#|##.#|#.##|#..#|#..#',
  O: '.#.|#.#|#.#|#.#|.#.', P: '##.|#.#|##.|#..|#..', R: '##.|#.#|##.|#.#|#.#', S: '.##|#..|.#.|..#|##.',
  T: '###|.#.|.#.|.#.|.#.', U: '#.#|#.#|#.#|#.#|###', '&': '.#..|#.#.|.#..|#.#.|.#.#',
};
const PLANE = ['...........#.', '..........##.', '#############', '.###########.', '....###......'];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const today = new Date();
const SEED = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
const INTRO = 1700;      // ms the stage takes to scroll in
const PAD = 0.4;         // how far it scrolls, as a share of the width, for the nearest layer

let cv, ctx, sky, far, mid, near, S, w, h, gy, capY, boxes, props, clouds, keep, nav, navDx = -1;
let G, OX = 0;
let t0 = 0, last = 0, raf = 0, rt = 0, running = false, vw = 0, vh = 0, footH = -1, clearKey = '';

const rng = s => { s %= 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const u32 = hex => { const n = parseInt(hex.slice(1), 16); return (0xff000000 | (n & 0xff) << 16 | (n & 0xff00) | n >> 16) >>> 0; };
const fill = (c, x, y, ww = 1, hh = 1) => { G.fillStyle = c; G.fillRect(x + OX, y, ww, hh); };
const hash = (x, y) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + SEED) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/* the highest row a thing may reach in column x, so that it stays under the text */
const capAt = x => capY[Math.max(0, Math.min(w - 1, x))];
const clear = (x0, x1, y) => { for (let x = Math.floor(x0); x < x1; x++) if (y < capAt(x)) return false; return true; };

function layer(speed) {
  const pad = Math.round(w * PAD * speed), c = document.createElement('canvas');
  c.width = w + pad; c.height = h;
  return { c, g: c.getContext('2d'), pad };
}
function use(l) { G = l.g; OX = l.pad; }

function setup(animate) {
  vw = innerWidth; vh = innerHeight;
  S = vw < 600 ? 2 : Math.max(3, Math.round(vw / 480));
  w = Math.ceil(vw / S); h = Math.ceil(vh / S);
  cv.width = w; cv.height = h;
  cv.style.width = w * S + 'px'; cv.style.height = h * S + 'px';
  const f = document.querySelector('.foot');
  footH = f ? f.offsetHeight : 0;
  gy = h - Math.ceil(footH / S) - 10;
  const portrait = w / h < 1;
  const text = clearance();
  clearKey = keyOf(text);
  capY = new Int32Array(w);
  // the text as boxes [x0, x1, y0, y1] on the canvas, where a still cloud should not sit
  boxes = (text || []).map(([l, rg, b, tp]) => [l / S, rg / S, (tp - (vh - h * S)) / S, (b - (vh - h * S)) / S]);
  for (const [l, rg, b] of text || []) {
    const low = Math.ceil((b - (vh - h * S)) / S) + 6;
    for (let x = Math.max(0, Math.floor(l / S) - 3); x < Math.min(w, Math.ceil(rg / S) + 3); x++) capY[x] = Math.max(capY[x], low);
  }
  const r = rng(SEED);
  drawSky(portrait);
  far = layer(0.25); use(far); drawFar(r, portrait);
  mid = layer(0.6); use(mid); drawMid(r, portrait);
  near = layer(1); use(near); drawNear(r, portrait);
  clouds = makeClouds(r);
  t0 = animate && !reduce ? performance.now() : -1e9;
  slide(t0 > 0 ? 0 : 1);
}

/* sky: dithered bands of haze, and a pale sun */
function drawSky(portrait) {
  sky = document.createElement('canvas');
  sky.width = w; sky.height = h;
  G = sky.getContext('2d'); OX = 0;
  const img = G.createImageData(w, h), buf = new Uint32Array(img.data.buffer);
  const st = P.sky.map(([f, c]) => [Math.round(f * gy), u32(c)]);
  for (let y = 0, i = 0; y < h; y++) {
    while (i + 1 < st.length && st[i + 1][0] <= y) i++;
    const nx = st[i + 1], k = nx ? y - (nx[0] - 4) : -1;
    for (let x = 0; x < w; x++) buf[y * w + x] = k >= 0 && BAYER[y & 1][x & 1] <= k ? nx[1] : st[i][1];
  }
  G.putImageData(img, 0, 0);
  const sx = Math.round(w * (portrait ? 0.82 : 0.12)), sy = Math.round(gy * (portrait ? 0.07 : 0.15));
  for (let dy = -13; dy <= 13; dy++) {
    for (let dx = -13; dx <= 13; dx++) {
      const d = dx * dx + dy * dy;
      if (d <= 46) fill(P.sun, sx + dx, sy + dy);
      else if (d <= 90 && ((dx + dy) & 1) === 0) fill(P.halo, sx + dx, sy + dy);
    }
  }
}

/* far: two ridges of hazy hills with pines on them, a dome and a bell tower in the distance */
function drawFar(r, portrait) {
  const ridge = (base, a, col, top, p1, p2) => {
    const crest = x => gy - base - Math.round(Math.sin(x / 41 + p1) * a + Math.sin(x / 15 + p2) * a * 0.35);
    for (let x = -far.pad; x < w; x++) {
      const y = Math.max(crest(x), capAt(x));
      if (y >= gy) continue;
      fill(col, x, y, 1, gy - y);
      fill(top, x, y, 1, 1);
    }
    return crest;
  };
  const b = Math.max(8, Math.round(gy * 0.08));
  ridge(b + 4, b * 0.5, P.hill[0], P.hill[2], r() * 6.3, r() * 6.3);
  const crest = ridge(Math.round(b * 0.55), b * 0.3, P.hill[1], P.hill[0], r() * 6.3, r() * 6.3);
  const dx = Math.round(w * (portrait ? 0.24 : 0.33)), R = 8;
  if (clear(dx - 16, dx + 17, gy - 33)) {
    const c = P.hill[3], lit = P.hill[2];
    fill(c, dx - 16, gy - 9, 33, 9);
    fill(c, dx - 9, gy - 15, 19, 6);
    for (let i = -7; i <= 7; i += 3) fill(P.hill[1], dx + i, gy - 13, 1, 2);
    for (let l = 0; l < R; l++) {
      const v = (l + 0.5) / R, hw = Math.round(R * (1 - v ** 2.5) ** 0.4);
      fill(c, dx - hw, gy - 16 - l, hw * 2 + 1, 1);
      fill(lit, dx - hw, gy - 16 - l, 1, 1);
    }
    fill(c, dx - 1, gy - 16 - R - 4, 3, 4);
    fill(c, dx, gy - 16 - R - 8, 1, 4);
    fill(c, dx - 1, gy - 16 - R - 7, 3, 1);
  }
  const tx = dx + Math.round(w * (portrait ? 0.3 : 0.17));
  if (clear(tx - 3, tx + 4, gy - 30)) {
    fill(P.hill[3], tx - 3, gy - 26, 7, 26);
    fill(P.hill[3], tx - 2, gy - 28, 5, 2);
    fill(P.hill[3], tx - 1, gy - 30, 3, 2);
    fill(P.hill[1], tx - 1, gy - 22, 3, 2);
    fill(P.hill[2], tx - 3, gy - 26, 1, 26);
  }
  // distant umbrella pines along the near ridge, clear of the dome and the tower
  for (let x = Math.round(w * 0.03 + r() * 20); x < w; x += 34 + (r() * 40 | 0)) {
    const cw = 7 + (r() * 5 | 0), th = 4 + (r() * 4 | 0), y = crest(x) + 1, c = P.hill[3];
    if (Math.abs(x - dx) < 24 + cw || Math.abs(x - tx) < 8 + cw || !clear(x - (cw >> 1) - 1, x + (cw >> 1) + 2, y - th - 4)) continue;
    fill(c, x, y - th, 1, th);
    fill(c, x - (cw >> 1) + 2, y - th - 3, cw - 4, 1);
    fill(c, x - (cw >> 1), y - th - 2, cw, 1);
    fill(c, x - (cw >> 1) + 1, y - th - 1, cw - 2, 1);
  }
}

/* mid: umbrella pines behind the forum and beyond the Colosseum's low side, then the
   Colosseum, the forum, and one more pine in the open */
function drawMid(r, portrait) {
  keep = null;
  const spot = amphitheatre(Math.round(w * (portrait ? 0.44 : 0.6)));
  const fx = Math.round(w * (portrait ? 0.05 : 0.06));
  pineTree(r, fx + (portrait ? 34 : 50), 0.95);
  if (spot) {
    const L = layout(spot[2]), over = L.y[2] + Math.round(L.t[2] * 0.3) + 4;   // trunks show over the inner ring
    pineTree(r, Math.round(spot[0] + spot[1] * 0.8), 0.8, over);
    pineTree(r, Math.round(spot[0] + spot[1] * 0.95), 0.7, over);
    arena(...spot);
  }
  forum(r, fx, portrait);
  if (!portrait) pineTree(r, Math.round(w * 0.47), 1);
}

/* The Colosseum, measured. A platform of two steps; three arcades, Tuscan, Ionic and Corinthian,
   of 0.22, 0.25 and 0.24 of the rest of the height; and the attic, the tallest storey, with flat
   pilasters, a small window in every other bay and three corbels a bay for the awning's masts.
   Rows count up from the ground. */
function layout(H) {
  const rest = H - 2, t = [0.219, 0.248, 0.242].map(f => Math.round(rest * f));
  const BW = Math.max(6, Math.round(t[0] * 0.75)), P = Math.max(2, Math.round(BW * 0.36));
  return { H, t, BW, P, O: BW - P, y: [2, 2 + t[0], 2 + t[0] + t[1], 2 + t[0] + t[1] + t[2], H] };
}
const ENT = { 4: ['hi', 'lt', 'sh', 'md'], 3: ['hi', 'lt', 'sh'], 2: ['hi', 'sh'] };  // cornice, its shadow, frieze
const entRows = t => (t >= 13 ? 4 : t >= 9 ? 3 : 2);
const PIERS = { 2: ['hi', 'sh'], 3: ['hi', 'md', 'sh'], 4: ['lt', 'hi', 'md', 'sh'], 5: ['lt', 'hi', 'lt', 'md', 'sh'] };
const sillOf = (L, i) => (i ? Math.max(2, Math.round(L.t[i] * 0.13)) : 0);   // the pedestal band under an upper arcade
/* where (bx, ty) of a bay of tier i falls: 0 in its arch, 1 on the ring of voussoirs, 2 on the wall */
function arch(L, i, ty, bx) {
  const t = L.t[i], R = L.O / 2, cap = t >= 11 ? 1 : 0;
  const spring = Math.max(1, Math.min(Math.round(t * (i ? 0.55 : 0.5)), t - entRows(t) - cap - Math.ceil(R)));
  if (ty < sillOf(L, i) || bx < L.P) return 2;
  const dx = bx - L.P - (L.O - 1) / 2, dy = Math.max(0, ty - spring + 0.5), r2 = dx * dx + dy * dy;
  return r2 < R * R ? (ty >= spring ? 3 : 0) : r2 < (R + 1) * (R + 1) ? 1 : 2;   // 3: inside, under the head
}
/* the inside of an arch, marked with a leading '_': in the shadow of its head and its left pier,
   the right jamb catching the sun */
const inside = (L, k, bx) => (k === 3 || bx === L.P ? '_dd' : bx === L.BW - 1 ? '_sh' : '_dk');
/* the outer face. Y: the storeys' bottom rows in this column, which perspective stretches a little */
function outerKey(L, Y, pf, py, plain) {
  if (py < Y[0]) return py === Y[0] - 1 ? 'hi' : 'md';
  const bay = Math.floor(pf / L.BW), bx = pf - bay * L.BW;
  if (py >= Y[3]) {
    const A = Y[4] - Y[3], ay = py - Y[3], j = A - 1 - ay;
    if (j < 3) return ENT[3][j];
    if (plain) return 'lt';
    if ((j === 4 || (j === 5 && A >= 16)) && [1, 3, 5].some(n => bx === L.P + Math.floor(L.O * n / 6))) return j === 4 && A >= 16 ? 'hi' : 'dk';
    if (bx < L.P) return bx ? 'lt' : 'hi';
    if (bx === L.P) return 'md';
    const wy = Math.round(A * 0.38), wh = Math.max(2, Math.round(A * 0.22)), ww = Math.max(1, Math.round(L.O * 0.4)), wx = L.P + ((L.O - ww) >> 1);
    if (bay & 1 && ay >= wy && ay < wy + wh && bx >= wx && bx < wx + ww) return '_dd';
    return 'lt';
  }
  const i = py >= Y[2] ? 2 : py >= Y[1] ? 1 : 0, t = Y[i + 1] - Y[i], ty = py - Y[i], j = t - 1 - ty, E = entRows(L.t[i]);
  if (j < E) return ENT[E][j];
  const sill = sillOf(L, i);
  if (ty < sill) return ty === sill - 1 ? 'hi' : 'md';
  if (plain) return 'lt';
  if (bx < L.P) {
    if (j === E && L.t[i] >= 11) return i === 1 && L.P > 2 && (bx === 0 || bx === L.P - 1) ? 'dk' : 'hi';   // capitals; Ionic volutes
    if (j === E + 1 && i === 2 && L.t[i] >= 13) return bx & 1 ? 'md' : 'lt';                               // Corinthian leaves
    return (PIERS[L.P] || PIERS[5])[Math.min(bx, 4)];
  }
  const k = arch(L, i, ty, bx);
  return k === 0 || k === 3 ? inside(L, k, bx) : k === 1 ? 'md' : 'lt';
}
/* the inner ring: plain piers, two storeys of arches, and a band with small windows up to its top */
function innerKey(L, Y, top, pf, py) {
  if (py < Y[0]) return py === Y[0] - 1 ? 'lt' : 'md';
  const bay = Math.floor(pf / L.BW), bx = pf - bay * L.BW;
  if (py >= Y[2]) {
    const j = top - 1 - py, ww = Math.max(1, Math.round(L.O * 0.4)), wx = L.P + ((L.O - ww) >> 1);
    if (j < 2) return j ? 'md' : 'hi';
    if (top - Y[2] >= 5 && (j === 2 || j === 3) && bay & 1 && bx >= wx && bx < wx + ww) return '_dd';
    return bx === 0 ? 'hi' : 'lt';
  }
  const i = py >= Y[1] ? 1 : 0, j = Y[i + 1] - 1 - py;
  if (j < 2) return j ? 'sh' : 'lt';
  if (bx < L.P) return bx === 0 ? 'hi' : bx === L.P - 1 ? 'sh' : 'lt';
  const k = arch(L, i, py - Y[i], bx);
  return k === 0 || k === 3 ? inside(L, k, bx) : k === 1 ? 'md' : 'lt';
}
const weather = (k, x, y) => (hash(x, y) < 0.05 ? DARKER[k] : k);

/* Where it goes, as [left, width, height]: the biggest that fits whole beside the text, else the
   biggest that may run off the right edge, and a small one only when nothing else fits */
function amphitheatre(x0) {
  const room = (a, b) => { let m = Infinity; for (let x = Math.max(0, a); x < Math.min(w, b); x++) m = Math.min(m, gy - capAt(x)); return m; };
  const x1 = x0 + w * 0.18;
  const whole = H => {
    for (let xa = x0; xa <= x1; xa += 2) {
      const W = Math.min(Math.round(H * 2.6), w - 2 - xa);
      if (W >= Math.round(H * 2.2) && room(xa, xa + W) >= H) return [xa, W];
    }
  };
  const runs = H => { for (let xa = x0; xa <= x1; xa += 2) if (room(xa, xa + Math.round(H * 2.6)) >= H) return [xa, Math.round(H * 2.6)]; };
  for (const [Hs, fit] of [[[84, 72, 60, 48], whole], [[84, 72, 60, 48], runs], [[36], whole], [[36], runs]]) {
    for (const H of Hs) { const p = fit(H); if (p) return [p[0], p[1], H]; }
  }
}

/* The Colosseum as it stands today, seen from the Forum. Its plan is an ellipse: the bays narrow
   and turn from the light towards its ends, and the wall stands taller in the middle, where it is
   nearest. Left: the outer ring, whole, until Valadier's buttress cuts it down in one smooth slope
   of travertine; the last arches of its third storey are open to the sky. Then its two lower
   arcades for a few bays, and the inner ring, lower, curving away to the right. Only sky behind */
const Q = 0.12;   // how much nearer the middle of the wall is than its ends
function arena(xa, W, H) {
  keep = [xa, xa + W];   // nothing in front of it
  const L = layout(H), a = W / 2, xc = xa + a;
  const xs = Math.round(xa + W * 0.47);           // the whole outer ring ends here, at the top of the slope
  const xb = xs + Math.round(L.BW * 1.4);         // the foot of the slope
  const xi = xb + Math.round(L.BW * 1.5);         // the outer ring's lower arcades stop, the inner ring shows
  const dark = (k, n) => { for (; n > 0; n--) k = DARKER[k]; return k; };
  for (let x = xa; x < Math.min(w, xa + W); x++) {
    const u = Math.max(-1, Math.min(1, (x + 0.5 - xc) / a)), th = Math.asin(u), c = Math.cos(th);
    const Y = L.y.map(v => Math.round(v * (1 - Q) / (1 - Q * c)));   // the storeys' bottom rows here
    const pf = Math.round(a * (th + Math.PI));                         // where on the facade this column falls
    const plain = 1 / Math.max(0.03, c) > 2.4;                         // too foreshortened for arches
    // light from the front left, one step of shade for each bay that turns far enough from it
    const tb = (Math.floor(pf / L.BW) + 0.5) * L.BW / a - Math.PI;
    const shade = Math.round(Math.max(0, Math.min(2, (0.85 - Math.cos((plain ? th : tb) + 0.6)) / 0.45)));
    const edge = x === xa || x === xa + W - 1;
    const put = (pal, k, py, n = shade) => fill(pal[edge ? 'dk' : dark(k, n)], x, gy - 1 - py);
    const opening = k => k[0] === '_';
    if (x < xi) {
      const slope = x >= xs && x < xb, low = x >= xb;
      const top = low ? Y[2] : slope ? Math.round(Y[4] - (Y[4] - Y[2]) * (x - xs + 1) / (xb - xs)) : Y[4];
      const wedge = slope && x >= xb - Math.max(2, Math.round(L.BW * 0.5));
      for (let py = 0; py < top; py++) {
        let k = outerKey(L, Y, pf, py, plain);
        if (slope && py >= Y[2] && py >= top - 2) k = py === top - 1 ? 'hi' : 'lt';    // the cut, catching the sun
        else if (wedge && py >= Y[2]) k = (py & 3) === 0 ? 'md' : 'lt';                // the buttress
        else if (opening(k) && py >= Y[2] && py < Y[3] && x >= xs - Math.round(L.BW * 2.5)) continue;  // sky through
        else if (opening(k) && low && py >= Y[1]) continue;
        else k = opening(k) ? k.slice(1) : weather(k, x, py);
        put(P.stone, k, py);
      }
    } else {
      const top = Y[2] + Math.round((Y[3] - Y[2]) * 0.3);
      for (let py = 0; py < top; py++) {
        let k = !plain || py < Y[0] ? innerKey(L, Y, top, pf, py)
          : py === top - 1 ? 'hi' : py === Y[1] - 1 || py === Y[2] - 1 ? 'lt' : py === Y[1] - 2 || py === Y[2] - 2 ? 'sh' : 'md';
        if (opening(k) && x < xi + 2 * L.BW && py >= Y[1] && py < Y[2]) continue;
        k = opening(k) ? k.slice(1) : weather(k, x, py);
        put(P.warm, k, py, Math.min(1, shade));
      }
    }
  }
}

/* forum: two whole columns carrying a piece of entablature, then broken ones, and a fallen drum */
function forum(r, x0, portrait) {
  const n = portrait ? 3 : 4, sp = 15;
  let lim = Infinity;
  for (let x = x0 - 5; x < x0 + sp + 13; x++) lim = Math.min(lim, gy - capAt(x));
  let shaft = Math.min(46, lim - 3 - 4 - 9 - 2);
  const whole = shaft >= 18;
  if (!whole) shaft = Math.max(0, lim - 8);
  const tops = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + i * sp;
    let room = Infinity;
    for (let c = x - 2; c < x + 9; c++) room = Math.min(room, gy - capAt(c));
    const want = whole && i < 2 ? shaft : Math.round([46, 46, 31, 15][i] * (0.85 + r() * 0.2));
    const s = Math.min(want, room - 7);
    if (s < 4) continue;
    tops.push(column(x, s, whole && i < 2));
  }
  if (whole && tops.length >= 2) {
    const y = tops[0], xe0 = x0 - 4, xe1 = x0 + sp + 11;
    fill(P.stone.lt, xe0, y - 4, xe1 - xe0, 4);
    fill(P.stone.sh, xe0, y - 1, xe1 - xe0, 1);
    fill(P.stone.md, xe0 + 1, y - 7, xe1 - xe0 - 2, 3);
    for (let x = xe0 + 3; x < xe1 - 2; x += 4) fill(P.stone.dk, x, y - 6, 1, 2);
    fill(P.stone.hi, xe0 - 1, y - 9, xe1 - xe0 + 2, 1);
    fill(P.stone.lt, xe0 - 1, y - 8, xe1 - xe0 + 2, 1);
  }
  const fx = x0 + n * sp + 2;
  if (clear(fx, fx + 13, gy - 6)) {
    fill(P.stone.md, fx, gy - 6, 13, 6);
    fill(P.stone.lt, fx, gy - 5, 13, 1);
    fill(P.stone.hi, fx, gy - 6, 13, 1);
    fill(P.stone.sh, fx, gy - 2, 13, 1);
    fill(P.stone.hi, fx, gy - 6, 2, 6);
    fill(P.stone.dk, fx + 12, gy - 5, 1, 5);
  }
}

function column(x, shaft, whole) {
  const yb = gy - 3, F = ['md', 'hi', 'lt', 'hi', 'lt', 'md', 'sh'];
  fill(P.stone.md, x - 1, yb, 9, 3);
  fill(P.stone.hi, x - 1, yb, 9, 1);
  fill(P.stone.sh, x + 7, yb, 1, 3);
  for (let i = 0; i < 7; i++) {
    const cut = whole ? 0 : Math.round(hash(x + i, 3) * 3) + (i > 3 ? 2 : 0);
    const top = yb - shaft + cut;
    for (let y = top; y < yb; y++) fill(P.stone[(yb - y) % 11 === 0 ? 'sh' : weather(F[i], x + i, y)], x + i, y);
    if (!whole) fill(P.stone.hi, x + i, top);
  }
  if (!whole) return yb - shaft;
  const yc = yb - shaft;
  fill(P.stone.lt, x - 1, yc - 2, 9, 2);
  fill(P.stone.dk, x - 1, yc - 1, 1, 1);
  fill(P.stone.dk, x + 7, yc - 1, 1, 1);
  fill(P.stone.md, x - 2, yc - 3, 11, 1);
  fill(P.stone.hi, x - 2, yc - 4, 11, 1);
  return yc - 4;
}

/* a Roman umbrella pine: a tall bare trunk, a little bent, forking into two limbs under a broad
   crown of clumps, flat underneath and in shade there, lit on top from the left. s scales it for
   distance; its trunk is at least rise rows tall, when it has to show over something */
function pineTree(r, x, s = 1, rise = 0) {
  const cw = Math.round((28 + r() * 12) * s), ch = Math.max(6, Math.round(cw * 0.4)), half = cw >> 1;
  const lean = (r() < 0.5 ? -1 : 1) * (0.08 + r() * 0.1);
  let th = Math.max(rise, Math.round((42 + r() * 12) * s));
  const fits = () => clear(x - half - 4, x + half + 5, gy - th - ch);
  while (th > Math.max(rise, 20 * s) && !fits()) th -= 2;
  if (!fits()) return;
  const off = i => Math.round(lean * (i / th) ** 2 * th), tf = Math.round(th * 0.72), sp = Math.max(2, Math.round(cw * 0.17));
  for (let i = 0; i < th; i++) {
    const xt = x + off(i);
    if (i < tf) {
      const tw = i < th * 0.3 && s > 0.85 ? 3 : 2;
      fill(P.pine.t, xt, gy - 1 - i, tw, 1);
      fill(P.pine.to, xt + tw, gy - 1 - i, 1, 1);
    } else {
      const f = (i - tf + 1) / (th - tf), xl = Math.round(xt - sp * f), xr = Math.round(xt + 1 + sp * f);
      fill(P.pine.t, xl - (s > 0.85 ? 1 : 0), gy - 1 - i, s > 0.85 ? 2 : 1, 1);
      fill(P.pine.t, xr, gy - 1 - i, 1, 1);
      fill(P.pine.to, xr + 1, gy - 1 - i, 1, 1);
    }
  }
  const cx = x + off(th), top = gy - th - ch;
  const n = Math.max(3, Math.round(cw / 8)), blobs = [[0, ch * 0.2, cw * 0.24, ch * 0.3]];
  for (let i = 0; i < n; i++) blobs.push([-half + (i + 0.5) * cw / n, ch * 0.64, cw / n * 0.72 + 1, ch * 0.38]);
  for (let i = 1; i < n; i++) blobs.push([-half + i * cw / n, ch * 0.38, cw / n * 0.7 + 1, ch * 0.36]);
  const inC = (dx, dy) => blobs.some(([bx, by, rx, ry]) => ((dx - bx) / rx) ** 2 + ((dy - by) / ry) ** 2 <= 1);
  for (let dy = 0; dy < ch; dy++) {
    for (let dx = -half - 2; dx <= half + 2; dx++) {
      if (!inC(dx, dy)) continue;
      const v = hash(cx + dx, top + dy);
      let k = 'c';
      if (!inC(dx, dy + 1)) k = 's';
      else if (!inC(dx, dy - 1) || !inC(dx - 1, dy)) k = dy < ch * 0.5 ? 'l' : 'h';
      else if (!inC(dx + 1, dy)) k = 's';
      else if (dy > ch * 0.62) k = v < 0.5 ? 's' : 'c';
      else k = v < 0.2 ? 'h' : v > 0.88 ? 's' : 'c';
      fill(P.pine[k], cx + dx, top + dy);
    }
  }
}

/* near: the street, then props on it, each one only where it fits */
function drawNear(r, portrait) {
  pavement();
  props = [];
  const at = f => Math.round(w * f);
  signpost(at(portrait ? 0.86 : 0.52));   // first: the links must find a place
  crates(at(portrait ? 0.25 : 0.24));
  // a tuft of grass here and there, where it grows between the setts
  for (let x = -near.pad; x < w; x += 3) {
    if (hash(x, 11) < 0.04 && !props.some(([a, b]) => x >= a && x < b)) {
      fill(P.grass[0], x, gy - 2, 1, 2); fill(P.grass[1], x + 1, gy - 3, 1, 3); fill(P.grass[2], x + 2, gy - 1, 1, 1);
    }
  }
}

/* sampietrini: small square basalt setts with rounded corners, in rows that do not line up,
   smaller towards the horizon, their worn tops catching the sun */
function pavement() {
  const C = P.setts, x0 = -near.pad, up = { lt: 'hi', md: 'lt', sh: 'md' }, dn = { lt: 'md', md: 'sh', sh: 'gr' };
  fill(C.gr, x0, gy, w + near.pad, h - gy);
  for (let row = 0, y = gy + 1; y < h; row++) {
    const rh = row < 2 ? 3 : row < 4 ? 4 : 5, cw = rh + 1 + (row >> 1);   // each with its joint
    for (let i = 0, x = x0 - (hash(row, 3) * cw | 0); x < w; i++) {
      const v = hash(i, row + 50), sw = cw + (v < 0.3 ? -1 : v > 0.75 ? 1 : 0), fw = sw - 1, fh = rh - 1;
      const face = v > 0.42 && v < 0.5 ? 'sh' : hash(i, row + 90) < 0.4 ? 'md' : 'lt';
      for (let cy = 0; cy < fh; cy++) {
        for (let cx = 0; cx < fw; cx++) {
          if (fh >= 3 && (cx === 0 || cx === fw - 1) && (cy === 0 || cy === fh - 1)) continue;   // rounded corners
          const k = cy === 0 && cx < Math.max(1, fw - 2) ? up[face]
            : (cx === fw - 1 && cy > 0) || (cy === fh - 1 && cx === fw - 2) ? dn[face] : face;
          fill(C[k], x + cx, y + cy);
        }
      }
      x += sw;
    }
    y += rh;
  }
}

/* claim a stretch of ground for a prop that rises to row top; false if it would touch text,
   another prop, or stand in front of the Colosseum */
function place(x0, x1, top) {
  if (!clear(x0, x1, top) || props.some(([a, b]) => x1 > a - 3 && x0 < b + 3) || (keep && x1 > keep[0] - 2 && x0 < keep[1] + 2)) return false;
  props.push([x0, x1]);
  return true;
}


/* the crates, as near x as they fit: three of them, else two side by side */
function crates(pref) {
  const W = 18, H = 14, span = 2 * W - 1;
  for (const n of [3, 2]) {
    for (let k = 0; k < w; k++) {
      for (const x of k ? [pref - k, pref + k] : [pref]) {
        if (x < 1 || x + span > w - 1 || !place(x, x + span, n === 3 ? gy - 2 * H + 1 : gy - H)) continue;
        const stack = [[x, gy - H, 'LP'], [x + W - 1, gy - H, 'MIP'], [x + 9, gy - 2 * H + 1, 'B&B']];
        for (const [cx, cy, t] of stack.slice(0, n)) crate(cx, cy, W, H, t);
        return;
      }
    }
  }
}
function crate(x, y, W, H, label) {
  const C = P.wood;
  fill(C.o, x, y, W, H);
  fill(C.f, x + 1, y + 1, W - 2, H - 2);
  fill(C.h, x + 1, y + 1, W - 2, 1); fill(C.h, x + 1, y + 1, 1, H - 2);
  fill(C.s, x + 2, y + H - 2, W - 3, 1); fill(C.s, x + W - 2, y + 2, 1, H - 3);
  fill(C.s, x + 3, y + 3, W - 6, 1); fill(C.s, x + 3, y + H - 4, W - 6, 1);
  fill(C.pale, x + 3, y + 4, W - 6, H - 8);
  tiny(label, x + ((W - tinyWidth(label)) >> 1), y + ((H - 5) >> 1), C.t);
}


/* The signpost. Its boards are the links to the profiles, nav.signs in the page: each is drawn
   as pixel SVG on the scene's grid and laid over the canvas, and so is its post, so that the
   whole signpost goes away with the home screen. Tried in turn, first clear of the Colosseum and then in front of it if need be: the
   three boards on one post pointing both ways, then all one way, then side by side on short
   posts when there is little height, and on the smallest screens the logos without the names.
   A logo is 7x7; '.' lets the wood show through */
const SB = 9, SPT = 4;   // a board's height, and the length of its point
const LOGOS = {
  github: ['.kkkkk.', 'kk.k.kk', 'k.....k', 'k.....k', 'kk...kk', 'k.kk.kk', '.kk.kk.'],
  scholar: ['...B...', '.BBBBB.', 'BBBBBBB', '.BDDDB.', '..DDD..', '.LLLLL.', '..LLL..'],
  linkedin: ['.bbbbb.', 'bwbbbbb', 'bbbbbbb', 'bwbwwbb', 'bwbwbwb', 'bwbwbwb', '.bbbbb.'],
};
// the face is currentColor, so that CSS can light a board up under the pointer
const SPAL = { o: P.wood.o, f: 'currentColor', s: P.wood.h, t: P.wood.t, k: '#1f2328', B: '#4285f4', D: '#356ac3', L: '#a0c3ff', b: '#0a66c2', w: '#fff' };
const PPAL = { o: P.wood.o, q: P.wood.h, p: P.wood.f };   // the post: outline, lit side, wood
const f3rows = str => [0, 1, 2, 3, 4].map(y => [...str.toUpperCase()].map(ch => F3[ch].split('|')[y]).join('.'));
let boards = null;

function signpost(pref) {
  nav = nav || document.querySelector('.signs');
  if (!nav || !window.PX) return;
  boards = boards || [...nav.querySelectorAll('.sign')].map(a => ({ a, site: a.dataset.site, text: f3rows(a.dataset.board), svg: {} }));
  nav.classList.remove('up');
  // on phones the boards are 18px high: three rows apart, so that a finger finds the right one
  const gap = S < 3 ? 3 : 1, n = boards.length, tall = 3 + n * SB + (n - 1) * gap + 5, low = 3 + SB + 4;
  const len = (b, named) => (named ? 13 + b.text[0].length : 11) + SPT;   // a board's full width
  // boards as [x from the post, row from the top of the post, direction]; posts as x from the first
  const stack = dirs => ({ named: true, top: tall, posts: [0], boards: dirs.map((d, i) => [d > 0 ? -1 : 5 - len(boards[i], true), 3 + i * (SB + gap), d]) });
  const row = named => {
    let x = 0;
    const bs = boards.map(b => { const at = x; x += len(b, named) + 3; return [at, 3, 1]; });
    return { named, top: low, posts: bs.map(([at]) => at + 2), boards: bs };
  };
  const free = (a, b, y, front) => a >= 1 && b <= w - 1 && clear(a, b, y) && !props.some(([p, q]) => b > p - 3 && a < q + 3)
    && (front || !keep || b <= keep[0] - 2 || a >= keep[1] + 2);
  const fits = (L, x, front) => L.boards.every(([dx, dy], i) => free(x + dx, x + dx + len(boards[i], L.named), gy - L.top + dy, front))
    && L.posts.every(dx => free(x + dx, x + dx + 4, gy - L.top, front));
  const find = () => {
    for (const front of [false, true]) {
      for (const L of [stack([1, -1, 1]), stack([1, 1, 1]), stack([-1, -1, -1]), row(true), row(false)]) {
        const ends = [...L.boards.map(([dx], i) => [dx, dx + len(boards[i], L.named)]), ...L.posts.map(dx => [dx, dx + 4])];
        const lo = 1 - Math.min(...ends.map(e => e[0])), hi = w - 1 - Math.max(...ends.map(e => e[1]));
        for (let k = 0; k <= w; k++) {
          for (const x of k ? [pref - k, pref + k] : [pref]) if (x >= lo && x <= hi && fits(L, x, front)) return [L, x];
        }
      }
    }
  };
  const got = find();
  if (!got) return;
  const [L, x] = got, post = PX.svg(['oooo', ...Array(L.top - 1).fill('oqpo')], PPAL).replace('class="px"', 'class="px post"');
  nav.querySelectorAll('.post').forEach(el => el.remove());
  for (const dx of L.posts) {
    const px = x + dx;
    nav.insertAdjacentHTML('afterbegin', post);
    nav.firstElementChild.style.left = px * S + 'px';
    nav.firstElementChild.style.top = (gy - L.top) * S + 'px';
    props.push([px, px + 4]);
  }
  L.boards.forEach(([dx, dy, d], i) => {
    const b = boards[i], x0 = x + dx, y0 = gy - L.top + dy, old = b.a.querySelector('.brd');
    props.push([x0, x0 + len(b, L.named)]);
    if (old) old.remove();
    b.a.insertAdjacentHTML('beforeend', boardSvg(b, d, L.named));
    b.a.style.left = x0 * S + 'px';
    b.a.style.top = y0 * S + 'px';
  });
  nav.style.setProperty('--u', S + 'px');
  nav.style.setProperty('--h', h * S + 'px');
  nav.classList.add('up');
}

/* one board, the size of the old street signs: an outlined plank open towards its point, a
   darker row along the bottom, the logo, then the name in the 3x5 stencil */
function boardSvg(b, dir, named) {
  const key = dir + (named ? 'n' : '');
  if (b.svg[key]) return b.svg[key];
  const body = named ? 13 + b.text[0].length : 11, W = body + SPT, bx = dir > 0 ? 0 : SPT, open = dir > 0 ? body - 1 : 0;
  const g = Array.from({ length: SB }, () => Array(W).fill('.'));
  for (let y = 0; y < SB; y++) {
    for (let x = 0; x < body; x++) {
      const edge = y === 0 || y === SB - 1 || (x !== open && (x === 0 || x === body - 1));
      g[y][bx + x] = edge ? 'o' : y === SB - 2 ? 's' : 'f';
    }
  }
  for (let i = 1; i <= SPT; i++) {
    const x = dir > 0 ? body - 1 + i : SPT - i;
    for (let y = i; y < SB - i; y++) g[y][x] = y === i || y === SB - 1 - i ? 'o' : y === SB - 2 - i ? 's' : 'f';
  }
  const put = (rows, x0, y0, k) => rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') g[y0 + y][x0 + x] = k || c; }));
  put(LOGOS[b.site], bx + 2, 1);
  if (named) put(b.text, bx + 11, 2, 't');
  return (b.svg[key] = PX.svg(g.map(r => r.join('')), SPAL).replace('class="px"', 'class="px brd"'));
}

/* while the stage scrolls in, the boards ride along with the street */
function slide(e) {
  if (!nav || !near) return;
  const d = (near.pad - Math.round(near.pad * e)) * S;
  if (d !== navDx) nav.style.setProperty('--dx', (navDx = d) + 'px');
}


const tinyWidth = s => [...s].reduce((a, ch) => a + F3[ch].split('|')[0].length + 1, -1);
function tiny(s, x, y, c) {
  for (const ch of s) {
    const g = F3[ch].split('|');
    g.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') fill(c, x + i, y + j); });
    x += g[0].length + 1;
  }
}

/* clouds: puffy sprites lit from the upper left */
function makeClouds(r) {
  const out = [], n = Math.max(3, Math.round(w / 100));
  for (let i = 0; i < n; i++) {
    const cw = 40 + (r() * 44 | 0), ch = 13 + (r() * 9 | 0), base = ch - 1, blobs = [], m = 3 + (r() * 3 | 0);
    for (let k = 0; k < m; k++) {
      const end = k === 0 || k === m - 1, br = Math.min(base, ch * (end ? 0.38 + r() * 0.14 : 0.6 + r() * 0.38));
      blobs.push([Math.max(br, Math.min(cw - br - 1, cw * (k + 0.5) / m + (r() - 0.5) * 6)), base, br]);
    }
    const inside = (x, y) => y <= base && y >= 0 && x >= 0 && x < cw && blobs.some(([bx, by, br]) => (x - bx) ** 2 + ((y - by) * 1.1) ** 2 <= br * br);
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        if (!inside(x, y)) continue;
        let k = 0;
        if (y === base) k = 3;
        else if (y >= base - 2 || !inside(x + 1, y)) k = 2;
        else if (y >= base - 5 || (y >= base - 7 && (x + y) & 1) || (!inside(x + 2, y) && inside(x, y - 1))) k = 1;
        g.fillStyle = P.cloud[k];
        g.fillRect(x, y, 1, 1);
      }
    }
    let x0 = r() * (w + cw), y = Math.round(r() * gy * 0.4);
    for (let k = 0; reduce && k < 12 && boxes.some(([a, b, t, u]) => x0 - cw < b && x0 > a && y < u && y + ch > t); k++) {
      x0 = r() * (w + cw); y = Math.round(r() * gy * 0.4);
    }
    out.push({ c, x0, y, v: 1.5 + r() * 3 });
  }
  return out;
}

function drawClouds(T) {
  for (const cl of clouds) {
    const span = w + cl.c.width + 20;
    const x = ((cl.x0 - T / 1000 * cl.v) % span + span) % span - cl.c.width;
    ctx.drawImage(cl.c, Math.round(x), cl.y);
  }
}

function drawPlane(T) {
  if (reduce) return;
  const period = 40000, k = T % period, x = Math.round(w + 10 - k / 1000 * 38);
  if (x < -20) return;
  const y = Math.round(gy * 0.12) + (Math.floor(T / period) % 2) * 6;
  PLANE.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') fill(P.plane, x + i, y + j); });
}



function frame(t) {
  const p = Math.min(1, Math.max(0, (t - t0) / INTRO)), e = 1 - (1 - p) ** 3;
  const T = reduce ? 9000 : t, off = l => Math.round(-l.pad * e);
  G = ctx; OX = 0;
  ctx.drawImage(sky, 0, 0);
  drawClouds(T);
  drawPlane(T);
  ctx.drawImage(far.c, off(far), 0);
  ctx.drawImage(mid.c, off(mid), 0);
  ctx.drawImage(near.c, off(near), 0);
  OX = 0;
  slide(e);
}

function loop(t) {
  raf = requestAnimationFrame(loop);
  if (t - last < (t - t0 < INTRO ? 30 : 90)) return;   // smooth while the stage scrolls in, then cabinet pace
  last = t;
  frame(t);
}

function redraw() {
  setup(false);
  if (reduce) frame(performance.now());
}

function start() {
  cv = cv || document.getElementById('sky');
  if (!cv || running) return;
  ctx = cv.getContext('2d');
  running = true;
  setup(true);
  if (reduce) frame(performance.now());
  else raf = requestAnimationFrame(loop);
}

function stop() {
  running = false;
  cancelAnimationFrame(raf);
}

/* the home screen's name, subtitle and menu as [left, right, bottom, top] in page pixels; null when it is not shown */
function clearance() {
  const kids = [...document.querySelectorAll('.title.on > :not(.signs)')];
  return kids.length ? kids.map(k => { const b = k.getBoundingClientRect(); return [b.left, b.right, b.bottom + scrollY, b.top + scrollY]; }) : null;
}
const keyOf = c => (c ? c.map(a => a.map(Math.round).join()).join('|') : '');

/* re-measure when the footer or the title text moved (fonts loaded, back from a deep link) */
function refit() {
  if (!running) return;
  const f = document.querySelector('.foot'), c = clearance();
  if ((f && f.offsetHeight !== footH) || (c && keyOf(c) !== clearKey)) redraw();
}

addEventListener('resize', () => {
  clearTimeout(rt);
  rt = setTimeout(() => {
    if (running && (innerWidth !== vw || Math.abs(innerHeight - vh) > vh * 0.15)) redraw();
  }, 150);
});
document.addEventListener('visibilitychange', () => {
  if (!running || reduce) return;
  cancelAnimationFrame(raf);
  if (!document.hidden) raf = requestAnimationFrame(loop);
});

window.Sky = { start, stop, refit };
})();
