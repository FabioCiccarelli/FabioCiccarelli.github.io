/* Home screen logic: pixel text, the menu, one section per URL hash (#working/2 is the second
   page of working papers), and a plain text mode with the same pages, for people in a hurry.
   Without JavaScript every section shows, one after the other, with every paper. */
{
const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const store = {
  get: k => { try { return localStorage.getItem('fc.' + k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem('fc.' + k, v); } catch (e) { /* storage off: fine */ } },
};

root.classList.add('game');
$$('[data-px]').forEach(el => PX.text(el));
$$('[data-logo]').forEach(el => PX.logo(el));

const SCREENS = ['research', 'published', 'working', 'teaching', 'cv', 'contact'];
const PARENT = { published: 'research', working: 'research' };   // where Back and Esc lead
const screens = $$('.screen');
const links = $$('.menu a');
const plainBtn = $('#plain');
links.forEach(a => a.insertAdjacentHTML('afterbegin', `<span class="cur">${PX.svg(PX.grid('►'))}</span>`));
let cur = '', sel = 0;

/* the lists of papers: four a page, newest first; older ones are a page turn away */
const PER = 4;
const lists = {};
$$('.screen').forEach(sec => {
  const pager = $('.pager', sec);
  if (!pager) return;
  const papers = $$('.entries > li', sec), pages = Math.max(1, Math.ceil(papers.length / PER));
  pager.hidden = pages < 2;
  lists[sec.id] = { id: sec.id, papers, pages, page: 0, prev: $('.pg.prev', pager), next: $('.pg.next', pager), pgn: $('.pgn', pager) };
});

function paginate(L, n) {
  n = Math.min(Math.max(1, n), L.pages);
  if (n === L.page) return false;
  L.page = n;
  L.papers.forEach((li, i) => {
    const on = Math.floor(i / PER) + 1 === n;
    li.hidden = !on;
    li.classList.toggle('top', on && i % PER === 0);
  });
  L.prev.classList.toggle('off', n === 1);
  L.next.classList.toggle('off', n === L.pages);
  L.prev.href = '#' + L.id + (n > 2 ? '/' + (n - 1) : '');
  L.next.href = '#' + L.id + '/' + Math.min(n + 1, L.pages);
  PX.text(L.pgn, `Page ${n}/${L.pages}`);
  return true;
}

function select(i) {
  sel = (i + links.length) % links.length;
  links.forEach((a, j) => a.classList.toggle('sel', j === sel));
}

function show(id) {
  if (!SCREENS.includes(id)) id = 'start';
  if (id === cur) return;
  const prev = cur;
  cur = id;
  screens.forEach(s => s.classList.toggle('on', s.id === id));
  scrollTo(0, 0);
  if (id === 'start') {
    const i = links.findIndex(a => a.hash === '#' + (PARENT[prev] || prev));
    select(i < 0 ? sel : i);
    if (prev) links[sel].focus({ preventScroll: true });
    Sky.refit();
  } else {
    // back from a list of papers: on the button that opened it
    const from = PARENT[prev] === id && $(`#${id} a[href="#${prev}"]`);
    (from || $('#' + id + ' h2')).focus({ preventScroll: true });
  }
}

/* #working/2 -> the working papers, page 2. Every other list goes back to its first page */
function route() {
  const [id, n] = location.hash.slice(1).split('/');
  let turned = false;
  for (const L of Object.values(lists)) {
    const t = paginate(L, L.id === id ? parseInt(n, 10) || 1 : 1);
    if (L.id === id) turned = t;
  }
  if (turned && cur === id) {
    scrollTo(0, 0);
    $('#' + id + ' h2').focus({ preventScroll: true });
  }
  show(id);
}

function setPlain(on) {
  root.classList.toggle('plain', on);
  store.set('plain', on ? '1' : '');
  PX.text(plainBtn.firstElementChild, on ? 'Arcade mode' : 'Text mode');
  cur = '';
  const fromBtn = document.activeElement === plainBtn;
  if (on) Sky.stop();
  route();
  if (!on) Sky.start();
  if (fromBtn) plainBtn.focus({ preventScroll: true });
}

/* input: arrows and Enter on the home menu (arcade only), left and right arrows to turn the
   pages of papers, Esc or Backspace to go back: from a list of papers to Research, else home */
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const k = e.key, t = e.target, onCtl = t.closest && t.closest('a,button');
  if (cur === 'start') {
    if (root.classList.contains('plain')) return;
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault();
      select(sel + (k === 'ArrowDown' ? 1 : -1));
      links[sel].focus({ preventScroll: true });
    } else if ((k === 'Enter' && !onCtl) || (k === ' ' && (!onCtl || links.includes(t)))) {
      e.preventDefault();
      links[sel].click();
    }
  } else if (k === 'Escape' || (k === 'Backspace' && !onCtl)) {
    e.preventDefault();
    location.hash = PARENT[cur] || 'start';
  } else if (lists[cur] && (k === 'ArrowLeft' || k === 'ArrowRight')) {
    const L = lists[cur], to = L.page + (k === 'ArrowRight' ? 1 : -1);
    if (to >= 1 && to <= L.pages) {
      e.preventDefault();
      location.hash = cur + (to > 1 ? '/' + to : '');
    }
  }
});
links.forEach((a, i) => {
  a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && i !== sel) select(i); });
  a.addEventListener('focus', () => { if (i !== sel) select(i); });
});
addEventListener('hashchange', route);
plainBtn.addEventListener('click', () => setPlain(!root.classList.contains('plain')));
$('.skip').addEventListener('click', e => {
  e.preventDefault();
  setPlain(true);
  if (cur === 'start') links[0].focus();
});

/* boot */
select(0);
if (store.get('plain') === '1') setPlain(true);
else { route(); Sky.start(); }
if (document.fonts) document.fonts.ready.then(() => Sky.refit());
// a deep link (#research) makes the browser scroll to it after load: start from the top
addEventListener('load', () => scrollTo(0, 0));
}
