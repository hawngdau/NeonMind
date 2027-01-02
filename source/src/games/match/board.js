import { A, COLORS, glyph, el, center, cellFromPoint, fit, keyboard, clamp, gridBox } from '../kit.js';
import { FX } from '../../components/fx.js';
import { Match } from '../match/rules.js';

/* =================== Neon Match =================== */
export function match(S) {
  const cfg = S.cfg, n = cfg.size;
  let grid = Match.create(n, cfg.colors, S.rand), ice = [], collected = 0;
  let busy = false, selected = null, armed = false, down = null, hinted = [];
  for (let r = 0; r < n; r++) ice.push(new Array(n).fill(0));
  let boxed = 0;
  while (boxed < (cfg.crates || 0)) {
    const r = 2 + S.rand.int(n - 2), c = S.rand.int(n);
    if (grid[r][c].c !== -2) { grid[r][c].c = -2; boxed++; }
  }
  if (boxed && !Match.moves(grid).length) Match.reshuffle(grid, S.rand);
  const cratesLeft = () => grid.flat().filter(t => t && t.c === -2).length;
  let placed = 0;
  while (placed < cfg.ice) { /* lower rows are easier to reach */
    const r = 2 + S.rand.int(n - 2), c = S.rand.int(n);
    if (!ice[r][c]) { ice[r][c] = 1; placed++; }
  }
  const board = el('div', 'board match', S.stage);
  const iceLayer = el('div', 'layer', board), tileLayer = el('div', 'layer', board);
  const nodes = new Map();
  const pos = (node, r, c) => { node.style.transform = 'translate(' + c * 100 + '%,' + r * 100 + '%)'; };
  function render() {
    const live = new Set();
    grid.forEach((row, r) => row.forEach((t, c) => {
      if (!t) return;
      live.add(t.id);
      let node = nodes.get(t.id);
      if (!node) { node = el('div', 'tile', tileLayer); node.style.width = node.style.height = 100 / n + '%'; nodes.set(t.id, node); pos(node, r, c); }
      const look = t.c + ':' + t.s;
      if (node.dataset.look !== look) {
        node.dataset.look = look;
        node.innerHTML = '<i' + (t.s ? ' class="sp-' + t.s + '"' : '') + '>' + (t.s === 'x' ? '<b></b>' : t.c === -2 ? '<u></u>' : glyph(t.c)) + '</i>';
      }
      pos(node, r, c);
      node.classList.toggle('sel', !!selected && selected[0] === r && selected[1] === c);
      node.classList.toggle('hint', hinted.some(p => p[0] === r && p[1] === c));
    }));
    nodes.forEach((node, id) => { if (!live.has(id)) { node.remove(); nodes.delete(id); } });
    iceLayer.innerHTML = '';
    ice.forEach((row, r) => row.forEach((v, c) => {
      if (!v) return;
      const i = el('div', 'ice', iceLayer); i.style.width = i.style.height = 100 / n + '%'; pos(i, r, c);
    }));
  }
  const iceLeft = () => ice.flat().reduce((a, b) => a + b, 0);
  function progress() {
    if (cfg.kind === 'timed' || cfg.kind === 'endless') return S.progress('Score attack', 0);
    const parts = [S.score + ' / ' + cfg.target];
    if (cfg.ice) parts.push('Ice ' + iceLeft());
    if (cfg.crates) parts.push('Crates ' + cratesLeft());
    if (cfg.collect) parts.push('Cyan ' + Math.min(collected, cfg.collect) + '/' + cfg.collect);
    S.progress(parts.join('  ·  '), Math.min(1, S.score / cfg.target));
  }
  async function clearCells(cells, combo, made) {
    const keep = new Map((made || []).map(m => [m.p[0] + ',' + m.p[1], m.s]));
    const result = Match.expand(grid, cells);
    result.cells.push(...Match.cratesBeside(grid, result.cells));
    if (result.blasts) { A('bomb'); S.shake(); } else if (combo > 1) A('combo', combo); else A('match', combo);
    let sx = 0, sy = 0;
    result.cells.forEach(([r, c]) => {
      const t = grid[r][c], node = nodes.get(t.id), [x, y] = center(node);
      sx += x; sy += y;
      if (t.c === 0) collected++;
      ice[r][c] = 0;
      FX.burst(x, y, t.c >= 0 ? COLORS[t.c] : '#fff', 6);
      const s = keep.get(r + ',' + c);
      if (s) { t.s = s; if (s === 'x') t.c = -1; }
      else { node.classList.add('pop'); grid[r][c] = null; }
    });
    const pts = result.cells.length * 10 * combo;
    S.addScore(pts, sx / result.cells.length, sy / result.cells.length);
    if (combo > 1) S.combo(combo);
    await S.wait(190);
    const fresh = Match.collapse(grid, cfg.colors, S.rand);
    fresh.forEach(f => {
      const node = el('div', 'tile', tileLayer); node.style.width = node.style.height = 100 / n + '%';
      nodes.set(f.t.id, node); pos(node, f.from, f.c);
    });
    void tileLayer.offsetWidth; /* force a reflow so new tiles animate from above */
    render(); progress();
    await S.wait(260);
  }
  async function cascade(prefer, combo) {
    let runs = Match.runs(grid);
    while (runs.length) {
      const made = Match.specials(runs, prefer);
      await clearCells(runs.flatMap(r => r.cells), combo, made);
      combo++; prefer = [];
      runs = Match.runs(grid);
    }
  }
  async function settle() {
    if (!Match.moves(grid).length) { S.toast('No moves left, reshuffling'); await S.wait(300); Match.reshuffle(grid, S.rand); render(); }
    busy = false; progress(); render();
    if (cfg.kind !== 'timed' && cfg.kind !== 'endless') {
      if (S.score >= cfg.target && !iceLeft() && !cratesLeft() && collected >= cfg.collect) {
        const left = S.moves / cfg.moves;
        return S.win(left >= 0.3 ? 3 : left >= 0.1 ? 2 : 1);
      }
      if (S.moves === 0) S.outOfMoves('No moves left');
    }
  }
  async function trySwap(a, b) {
    if (busy || S.locked()) return;
    busy = true; selected = null; hinted = [];
    const valid = Match.isValid(grid, a, b);
    if (grid[a[0]][a[1]].c === -2 || grid[b[0]][b[1]].c === -2) { busy = false; A('error'); return S.toast('Match beside a crate to break it'); }
    if (valid) S.checkpoint();
    Match.swap(grid, a, b); render(); A('move');
    await S.wait(160);
    if (!valid) { Match.swap(grid, a, b); render(); A('error'); busy = false; return; }
    S.useMove();
    const ta = grid[a[0]][a[1]], tb = grid[b[0]][b[1]];
    if (ta.s === 'x' || tb.s === 'x') {
      const other = ta.s === 'x' ? tb : ta, both = ta.s === 'x' && tb.s === 'x';
      const cells = [];
      grid.forEach((row, r) => row.forEach((t, c) => { if (both || t === ta || t === tb || (other.c >= 0 && t.c === other.c)) cells.push([r, c]); }));
      [ta, tb].forEach(t => { if (t.s === 'x') t.s = null; });
      await clearCells(cells, 1);
      await cascade([], 2);
    } else await cascade([b, a], 1);
    settle();
  }
  async function blast(r, c) {
    busy = true; armed = false; board.classList.remove('armed'); S.bombUsed();
    const cells = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (r + i >= 0 && c + j >= 0 && r + i < n && c + j < n) cells.push([r + i, c + j]);
    A('bomb'); S.shake();
    await clearCells(cells, 1);
    await cascade([], 2);
    settle();
  }
  board.addEventListener('pointerdown', e => {
    e.preventDefault();
    const p = cellFromPoint(board, n, e.clientX, e.clientY);
    if (!p || busy || S.locked()) return;
    if (armed) { S.checkpoint(); blast(p[0], p[1]); return; }
    try { board.setPointerCapture(e.pointerId); } catch (_) {}
    down = { p, x: e.clientX, y: e.clientY };
  });
  board.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < board.clientWidth / n * 0.4) return;
    const a = down.p, b = Math.abs(dx) > Math.abs(dy) ? [a[0], a[1] + Math.sign(dx)] : [a[0] + Math.sign(dy), a[1]];
    down = null;
    if (b[0] >= 0 && b[1] >= 0 && b[0] < n && b[1] < n) trySwap(a, b);
  });
  board.addEventListener('pointerup', () => {
    if (!down) return;
    const p = down.p; down = null;
    if (selected && Math.abs(selected[0] - p[0]) + Math.abs(selected[1] - p[1]) === 1) trySwap(selected, p);
    else { selected = selected && selected[0] === p[0] && selected[1] === p[1] ? null : p; A('click'); render(); }
  });
  board.addEventListener('pointercancel', () => { down = null; });
  const at = [0, 0];
  keyboard(board, 'Match board', (dr, dc) => { at[0] = clamp(at[0] + dr, n); at[1] = clamp(at[1] + dc, n); return gridBox(at[0], at[1], n); }, () => {
    if (busy || S.locked()) return;
    const p = at.slice();
    if (armed) { S.checkpoint(); blast(p[0], p[1]); }
    else if (selected && Math.abs(selected[0] - p[0]) + Math.abs(selected[1] - p[1]) === 1) trySwap(selected, p);
    else { selected = selected && selected[0] === p[0] && selected[1] === p[1] ? null : p; A('click'); render(); }
  });
  render(); progress();
  return {
    busy: () => busy,
    save: () => ({ grid: grid.map(r => r.map(t => Object.assign({}, t))), ice: ice.map(r => r.slice()), collected }),
    restore(s) { grid = s.grid; ice = s.ice; collected = s.collected; selected = null; hinted = []; render(); progress(); },
    hint() {
      const moves = Match.moves(grid);
      const score = m => { if (grid[m[0][0]][m[0][1]].s === 'x' || grid[m[1][0]][m[1][1]].s === 'x') return 99; Match.swap(grid, m[0], m[1]); const v = Match.runs(grid).reduce((a, r) => a + r.cells.length + r.cells.filter(([y, x]) => ice[y][x]).length * 2, 0); Match.swap(grid, m[0], m[1]); return v; };
      hinted = moves.sort((a, b) => score(b) - score(a))[0] || []; render(); return hinted.length > 0;
    },
    shuffle() { Match.reshuffle(grid, S.rand); hinted = []; selected = null; render(); return true; },
    disarm() { armed = false; board.classList.remove('armed'); },
    bomb() { armed = true; board.classList.add('armed'); S.toast('Tap a tile to blast the 3×3 around it'); return true; },
    resize() { fit(S.stage, board, 1); },
    destroy() {}
  };
}
