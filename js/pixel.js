/* Pixel rendering for the whole site.
   A hand-made 5x7 bitmap font and a chunky 8x10 face for the logo, cast in molten metal.
   Everything is turned into crisp inline SVG; CSS sizes one pixel with --u. */
(() => {
const F5 = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#',
  B: '####.|#...#|#...#|####.|#...#|#...#|####.',
  C: '.###.|#...#|#....|#....|#....|#...#|.###.',
  D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
  E: '#####|#....|#....|####.|#....|#....|#####',
  F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.####',
  H: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  I: '###|.#.|.#.|.#.|.#.|.#.|###',
  J: '..###|...#.|...#.|...#.|#..#.|#..#.|.##..',
  K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
  L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
  N: '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
  O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  P: '####.|#...#|#...#|####.|#....|#....|#....',
  Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
  R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.###.|#...#|#....|.###.|....#|#...#|.###.',
  T: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#',
  X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
  Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
  1: '..#..|.##..|..#..|..#..|..#..|..#..|.###.',
  2: '.###.|#...#|....#|...#.|..#..|.#...|#####',
  3: '#####|...#.|..#..|...#.|....#|#...#|.###.',
  4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
  5: '#####|#....|####.|....#|....#|#...#|.###.',
  6: '..##.|.#...|#....|####.|#...#|#...#|.###.',
  7: '#####|....#|...#.|..#..|.#...|.#...|.#...',
  8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  9: '.###.|#...#|#...#|.####|....#|...#.|.##..',
  ' ': '...|...|...|...|...|...|...',
  '.': '.|.|.|.|.|.|#',
  ',': '..|..|..|..|..|.#|#.',
  ':': '.|.|#|.|.|#|.',
  ';': '..|..|.#|..|..|.#|#.',
  '-': '...|...|...|###|...|...|...',
  '–': '....|....|....|####|....|....|....',
  '·': '.|.|.|#|.|.|.',
  '?': '.###.|#...#|....#|...#.|..#..|.....|..#..',
  '!': '#|#|#|#|#|.|#',
  "'": '#|#|.|.|.|.|.',
  '/': '....#|....#|...#.|..#..|.#...|#....|#....',
  '=': '.....|.....|#####|.....|#####|.....|.....',
  '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  '(': '.#|#.|#.|#.|#.|#.|.#',
  ')': '#.|.#|.#|.#|.#|.#|#.',
  '&': '.##..|#..#.|#.#..|.#...|#.#.#|#..#.|.##.#',
  '©': '.#####.|#.....#|#..##.#|#.#...#|#..##.#|#.....#|.#####.',
  '►': '.......|###.##.|#######|#######|#######|###.##.|.......',   // the menu cursor: a cartridge
  '◄': '...#|..##|.###|####|.###|..##|...#',
  '▶': '#...|##..|###.|####|###.|##..|#...',
  '▲': '.......|...#...|..###..|.#####.|#######|.......|.......',
  '▼': '.......|.......|#######|.#####.|..###..|...#...|.......',
};

/* the logo face: 2-pixel strokes, 10 rows. Letters not drawn here fall back to an upscaled F5 glyph */
const F10 = {
  A: '.######.|########|##....##|##....##|########|########|##....##|##....##|##....##|##....##',
  B: '#######.|########|##....##|##....##|#######.|########|##....##|##....##|########|#######.',
  C: '.#######|########|##......|##......|##......|##......|##......|##......|########|.#######',
  E: '########|########|##......|##......|######..|######..|##......|##......|########|########',
  F: '########|########|##......|##......|######..|######..|##......|##......|##......|##......',
  I: '######|######|..##..|..##..|..##..|..##..|..##..|..##..|######|######',
  L: '##......|##......|##......|##......|##......|##......|##......|##......|########|########',
  O: '.######.|########|##....##|##....##|##....##|##....##|##....##|##....##|########|.######.',
  R: '#######.|########|##....##|##....##|########|#######.|##..##..|##...##.|##....##|##....##',
};

/* logo colours: polished yellow metal with a dark horizon line across the middle, a burnt
   extrusion, and a heavy black outline */
const LOGO = {
  h: '#fffbe6', 0: '#fff3a8', 1: '#ffe877', 2: '#ffd84d', 3: '#ffc62e', 4: '#b9500b',
  5: '#ffe58a', 6: '#ffbf2e', 7: '#f99a1b', 8: '#ec7612', 9: '#d2550c',
  e: '#7a2c0a', f: '#4a1a07', k: '#1a120b',
};

const rows = s => s.split('|');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let uid = 0;

function glyph(ch, font, h) {
  if (font[ch]) return rows(font[ch]);
  const g = rows(F5[ch] || F5['?']);
  if (h === 7) return g;
  const gw = g[0].length, nw = Math.round(gw * 1.6);
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: nw }, (_, x) => g[Math.floor(y * 7 / h)][Math.floor(x * gw / nw)]).join(''));
}

/* a string as rows of '#' and '.' */
function grid(str, font = F5, h = 7, gap = 1) {
  const out = Array(h).fill('');
  [...String(str).toUpperCase()].forEach((ch, i) => {
    const g = glyph(ch, font, h);
    for (let y = 0; y < h; y++) out[y] += (i ? '.'.repeat(gap) : '') + g[y];
  });
  return out;
}

/* rows of palette keys -> one SVG, one <path> per colour, horizontal runs merged */
function svg(g, pal = { '#': 'currentColor' }, extra = '') {
  const h = g.length, w = Math.max(0, ...g.map(r => r.length)), d = {};
  g.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x];
      let n = 1;
      while (row[x + n] === c) n++;
      if (c !== '.' && pal[c]) (d[c] = d[c] || []).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });
  const paths = Object.keys(d).map(c => `<path fill="${pal[c]}" d="${d[c].join('')}"/>`).join('');
  return `<svg class="px" viewBox="0 0 ${w} ${h}" style="--c:${w};--r:${h}" aria-hidden="true" focusable="false" shape-rendering="crispEdges">${paths}${extra}</svg>`;
}

/* pixel text: one SVG per word so lines wrap like normal text; the real words stay for screen readers */
function text(el, str) {
  const t = str ?? el.dataset.text ?? el.textContent.trim().replace(/\s+/g, ' ');
  el.dataset.text = t;
  const plain = str !== undefined ? t : (el.dataset.plain || t);
  el.classList.add('pxw');
  el.innerHTML = `<span class="sr">${esc(plain)}</span>` + t.split(' ').filter(Boolean).map(w => svg(grid(w))).join('');
}

/* the logo: chunky face, banded fill, 2px extrusion, a 2px outline with rounded corners,
   and a glint that sweeps across */
function logo(el) {
  const t = el.textContent.trim();
  const m = grid(t, F10, 10, 3);
  const E = 2, O = 2, W = m[0].length + E + 2 * O, H = 10 + E + 2 * O;
  const face = (x, y) => m[y - O] !== undefined && m[y - O][x - O] === '#';
  const ext = (x, y) => { for (let k = 1; k <= E; k++) if (face(x - k, y - k)) return k; return 0; };
  const solid = (x, y) => face(x, y) || ext(x, y) > 0;
  const g = [];
  let faceD = '';
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      if (face(x, y)) { row += face(x, y - 1) ? String(y - O) : 'h'; faceD += `M${x} ${y}h1v1h-1z`; continue; }
      const k = ext(x, y);
      if (k) { row += k === 1 ? 'e' : 'f'; continue; }
      let edge = false;
      for (let dy = -O; dy <= O && !edge; dy++) {
        for (let dx = -O; dx <= O; dx++) {
          if (Math.abs(dx) === O && Math.abs(dy) === O) continue;
          if (solid(x + dx, y + dy)) { edge = true; break; }
        }
      }
      row += edge ? 'k' : '.';
    }
    g.push(row);
  }
  const id = 'lg' + (++uid);
  const glint = `<clipPath id="${id}"><path d="${faceD}"/></clipPath><g clip-path="url(#${id})"><path class="glint" d="M${-H - 6} ${H}L-6 0h3L${-H - 3} ${H}z" fill="#fff" fill-opacity=".6"/></g>`;
  el.innerHTML = `<span class="sr">${esc(t)}</span>` + svg(g, LOGO, glint);
  el.querySelector('svg').style.setProperty('--gw', W + H + 12);
}

window.PX = { F5, F10, grid, svg, text, logo };
})();
