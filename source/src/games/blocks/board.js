import { A, COLORS, el, center, cellFromPoint, keyboard, clamp, gridBox } from '../kit.js';
import { FX } from '../../components/fx.js';
import { Store } from '../../services/storage.js';
import { Blocks } from '../blocks/rules.js';

/* =================== Block Master =================== */
export function blocks(S) {
  const cfg = S.cfg, n = cfg.size, SHAPES = Blocks.SHAPES;
  let b = [], lines = 0, streak = 0, tray, busy = false, armed = false, picked = null, drag = null;
  for (let r = 0; r < n; r++) b.push(new Array(n).fill(0));
  let filled = 0;
  while (filled < cfg.prefill) {
    const r = 3 + S.rand.int(n - 3), c = S.rand.int(n);
    if (!b[r][c]) { b[r][c] = 6; filled++; if (Blocks.fullLines(b).rows.length || Blocks.fullLines(b).cols.length) { b[r][c] = 0; filled--; } }
  }
  /* gems sit in empty cells; filling the cell is allowed, clearing its line collects the gem */
  let gems = [];
  while (gems.length < (cfg.gems || 0)) {
    const i = S.rand.int(n * n);
    if (!gems.includes(i) && !b[Math.floor(i / n)][i % n]) gems.push(i);
  }
  tray = Blocks.tray(b, cfg.pieceTier, S.rand);
  const wrap = el('div', 'blockwrap', S.stage);
  const board = el('div', 'board blocks', wrap);
  board.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
  const cells = [];
  for (let i = 0; i < n * n; i++) cells.push(el('div', 'cell', board));
  const trayEl = el('div', 'tray', wrap);
  const scoreAttack = cfg.kind === 'timed' || cfg.kind === 'endless';
  function pieceNode(p, cell) {
    const shape = SHAPES[p.shape], node = el('div', 'piece');
    node.style.gridTemplateColumns = 'repeat(' + shape[0].length + ',' + cell + 'px)';
    node.style.gridAutoRows = cell + 'px';
    shape.forEach(row => row.forEach(v => { el('span', v ? 'on k' + p.color : '', node); }));
    return node;
  }
  function render() {
    cells.forEach((cell, i) => { const v = b[Math.floor(i / n)][i % n]; cell.className = 'cell' + (v ? ' on k' + v : '') + (gems.includes(i) ? ' gem' : ''); });
    trayEl.innerHTML = '';
    const unit = Math.max(7, Math.min(18, Math.floor((parseInt(wrap.style.getPropertyValue('--slot'), 10) || 96) / 5.5)));
    tray.forEach((p, i) => {
      const slot = el('button', 'slot' + (picked === i ? ' picked' : ''), trayEl);
      slot.type = 'button';
      slot.setAttribute('aria-label', p ? 'Shape ' + (i + 1) : 'Empty slot');
      if (!p) return;
      slot.dataset.i = i;
      if (!Blocks.spots(b, SHAPES[p.shape]).length) slot.classList.add('nofit');
      slot.appendChild(pieceNode(p, unit));
    });
  }
  function progress() {
    if (scoreAttack) return S.progress('Lines ' + lines + (streak > 1 ? '  ·  ×' + streak : ''), 0);
    S.progress((cfg.gems ? 'Gems ' + gems.length + '  ·  ' : '') + 'Lines ' + Math.min(lines, cfg.lines) + ' / ' + cfg.lines + (streak > 1 ? '  ·  ×' + streak : ''), Math.min(1, lines / cfg.lines));
  }
  const preview = () => cells.forEach(c => c.classList.remove('ghost', 'bad', 'hint'));
  function ghost(i, r, c, cls) {
    preview();
    Blocks.cellsOf(SHAPES[tray[i].shape]).forEach(([y, x]) => {
      if (r + y >= 0 && c + x >= 0 && r + y < n && c + x < n) cells[(r + y) * n + c + x].classList.add(cls);
    });
  }
  function check() {
    if (!scoreAttack) {
      if (lines >= cfg.lines && !gems.length) { const left = S.moves / cfg.moves; return S.win(left >= 0.3 ? 3 : left >= 0.12 ? 2 : 1); }
      if (S.moves === 0) return S.outOfMoves('No pieces left');
    }
    if (!tray.some(p => p && Blocks.spots(b, SHAPES[p.shape]).length)) S.stuck('No shape fits on the board');
  }
  async function clearLines(full) {
    const gone = new Set();
    full.rows.forEach(r => { for (let c = 0; c < n; c++) gone.add(r * n + c); });
    full.cols.forEach(c => { for (let r = 0; r < n; r++) gone.add(r * n + c); });
    gone.forEach(i => { const [x, y] = center(cells[i]); FX.burst(x, y, COLORS[b[Math.floor(i / n)][i % n] % 8], 5); cells[i].classList.add('flash'); });
    await S.wait(220);
    gone.forEach(i => { b[Math.floor(i / n)][i % n] = 0; });
    gems = gems.filter(i => !gone.has(i));
  }
  async function place(i, r, c) {
    const p = tray[i];
    if (busy || S.locked() || !p || !Blocks.fits(b, SHAPES[p.shape], r, c)) return false;
    busy = true; picked = null; S.checkpoint();
    const used = Blocks.cellsOf(SHAPES[p.shape]);
    used.forEach(([y, x]) => { b[r + y][c + x] = p.color; });
    tray[i] = null; S.useMove(); A('move'); preview(); render();
    const [px, py] = center(cells[r * n + c]);
    const full = Blocks.fullLines(b), count = full.rows.length + full.cols.length;
    if (count) {
      streak++; lines += count; Store.data.stats.lines += count;
      S.addScore(used.length * 5 + count * 100 * count * streak, px, py);
      if (streak > 1 || count > 1) { A('combo', streak + count); S.combo(Math.max(streak, count)); } else A('match', 2);
      S.shake();
      await clearLines(full);
    } else { streak = 0; S.addScore(used.length * 5, px, py); }
    if (tray.every(x => !x)) tray = Blocks.tray(b, cfg.pieceTier, S.rand);
    busy = false; render(); progress(); check();
    return true;
  }
  async function blast(r, c) {
    busy = true; armed = false; board.classList.remove('armed'); S.bombUsed(); A('bomb'); S.shake();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const y = r + i, x = c + j;
      if (y < 0 || x < 0 || y >= n || x >= n) continue;
      const [px, py] = center(cells[y * n + x]); FX.burst(px, py, '#FF2E93', 5); b[y][x] = 0;
    }
    busy = false; render();
  }
  /* Drag: the shape floats above the finger so it stays visible. */
  function anchor(e) {
    const shape = SHAPES[tray[drag.i].shape], size = board.clientWidth / n, rect = board.getBoundingClientRect();
    const left = e.clientX - shape[0].length * size / 2, top = e.clientY - shape.length * size - (drag.touch ? 40 : -shape.length * size / 2);
    return { left, top, r: Math.round((top - rect.top) / size), c: Math.round((left - rect.left) / size) };
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.node && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    if (!drag.node) { drag.node = pieceNode(tray[drag.i], board.clientWidth / n); drag.node.classList.add('floating'); document.body.appendChild(drag.node); }
    const a = anchor(e);
    drag.node.style.transform = 'translate(' + a.left + 'px,' + a.top + 'px)';
    if (Blocks.fits(b, SHAPES[tray[drag.i].shape], a.r, a.c)) ghost(drag.i, a.r, a.c, 'ghost'); else preview();
  }
  function endDrag(e, cancelled) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag;
    if (d.node) {
      const a = anchor(e || d); d.node.remove(); preview(); drag = null;
      if (!cancelled && Blocks.fits(b, SHAPES[tray[d.i].shape], a.r, a.c)) place(d.i, a.r, a.c);
    } else { drag = null; if (!cancelled) { picked = picked === d.i ? null : d.i; A('click'); preview(); render(); } }
  }
  const up = e => endDrag(e, false), cancel = e => endDrag(e, true);
  trayEl.addEventListener('pointerdown', e => {
    const slot = e.target.closest('.slot');
    if (!slot || slot.dataset.i === undefined || busy || drag || S.locked()) return;
    e.preventDefault();
    drag = { i: +slot.dataset.i, id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', node: null };
  });
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  board.addEventListener('pointerdown', e => {
    const p = cellFromPoint(board, n, e.clientX, e.clientY);
    if (!p || busy || S.locked()) return;
    if (armed) { S.checkpoint(); blast(p[0], p[1]); return; }
    if (picked !== null && tray[picked]) place(picked, p[0], p[1]);
  });
  board.addEventListener('pointermove', e => {
    if (drag || picked === null || !tray[picked] || e.pointerType !== 'mouse') return;
    const p = cellFromPoint(board, n, e.clientX, e.clientY);
    if (p) ghost(picked, p[0], p[1], Blocks.fits(b, SHAPES[tray[picked].shape], p[0], p[1]) ? 'ghost' : 'bad');
  });
  const at = [0, 0];
  const preshow = () => { if (picked !== null && tray[picked]) ghost(picked, at[0], at[1], Blocks.fits(b, SHAPES[tray[picked].shape], at[0], at[1]) ? 'ghost' : 'bad'); };
  keyboard(board, 'Block board. Keys 1 to 3 choose a shape', (dr, dc) => { at[0] = clamp(at[0] + dr, n); at[1] = clamp(at[1] + dc, n); preshow(); return gridBox(at[0], at[1], n); }, () => {
    if (busy || S.locked()) return;
    if (armed) { S.checkpoint(); blast(at[0], at[1]); }
    else if (picked !== null && tray[picked]) place(picked, at[0], at[1]);
    else S.toast('Press 1, 2 or 3 to choose a shape first');
  });
  board.addEventListener('keydown', e => {
    const i = '123'.indexOf(e.key);
    if (i < 0 || busy || S.locked() || !tray[i]) return;
    picked = i; A('click'); render(); preshow();
  });
  render(); progress();
  return {
    busy: () => busy,
    save: () => ({ gems: gems.slice(), b: b.map(r => r.slice()), tray: tray.map(p => p && Object.assign({}, p)), lines, streak }),
    restore(s) { gems = s.gems; b = s.b; tray = s.tray; lines = s.lines; streak = s.streak; picked = null; preview(); render(); progress(); },
    hint() {
      const best = Blocks.best(b, tray);
      if (!best) return false;
      picked = best.idx; render(); ghost(best.idx, best.r, best.c, 'hint'); return true;
    },
    shuffle() { tray = Blocks.tray(b, cfg.pieceTier, S.rand); picked = null; preview(); render(); return true; },
    disarm() { armed = false; board.classList.remove('armed'); },
    bomb() { armed = true; picked = null; board.classList.add('armed'); S.toast('Tap the board to clear a 3×3 area'); return true; },
    resize() {
      endDrag(null, true);
      const w = S.stage.clientWidth, h = S.stage.clientHeight, land = w > h * 1.25;
      const slot = Math.floor(Math.max(44, Math.min(96, land ? (h - 20) / 3 : Math.min((w - 20) / 3, h * 0.22))));
      wrap.classList.toggle('side', land); wrap.style.setProperty('--slot', slot + 'px');
      const size = Math.floor(Math.max(120, Math.min(520, land ? Math.min(h, w - slot - 8) : Math.min(w, h - slot - 10))));
      board.style.width = board.style.height = size + 'px';
      render();
    },
    destroy() { if (drag && drag.node) drag.node.remove(); drag = null; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); }
  };
}
