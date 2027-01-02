import { isScoreAttack, starsFor, nextBoard } from '../shared.js';
import { A, el, center, fit, keyboard, clamp } from '../kit.js';
import { FX } from '../../components/fx.js';
import { Laser } from '../laser/rules.js';

export function laser(S) {
  const cfg = S.cfg, n = cfg.size, state = { boards: 0, busy: false };
  let p, armed = false, marked = -1;
  const board = el('div', 'board laser', S.stage), canvas = el('canvas', '', board), ctx = canvas.getContext('2d');
  const fresh = () => { p = Laser.generate(cfg, S.rand); marked = -1; };
  function draw() {
    const W = board.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1), u = W / (n + 1);
    const result = Laser.trace(p);
    S.progress('Crystals ' + result.lit.size + ' / ' + result.total, result.lit.size / result.total);
    if (!W) return;
    if (canvas.width !== Math.round(W * dpr)) canvas.width = canvas.height = Math.round(W * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, W);
    /* one spare half-cell of margin on every side shows where the beam enters and leaves */
    const X = c => (c + 1) * u, Y = r => (r + 1) * u;
    ctx.strokeStyle = 'rgba(160,180,255,.18)'; ctx.lineWidth = 1;
    for (let i = 0; i <= n; i++) { ctx.beginPath(); ctx.moveTo((i + 0.5) * u, u / 2); ctx.lineTo((i + 0.5) * u, (n + 0.5) * u); ctx.moveTo(u / 2, (i + 0.5) * u); ctx.lineTo((n + 0.5) * u, (i + 0.5) * u); ctx.stroke(); }
    ctx.lineCap = 'round'; ctx.strokeStyle = '#FF2E93'; ctx.shadowColor = '#FF2E93'; ctx.shadowBlur = 10; ctx.lineWidth = Math.max(2, u * 0.09);
    ctx.beginPath();
    result.segments.forEach(([r1, c1, r2, c2]) => { ctx.moveTo(X(c1), Y(r1)); ctx.lineTo(X(c2), Y(r2)); });
    ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#FF2E93'; ctx.fillRect(u * 0.05, Y(p.row) - u * 0.24, u * 0.42, u * 0.48);
    p.cells.forEach((cell, i) => {
      if (!cell) return;
      const x = X(i % n), y = Y(Math.floor(i / n)), k = u * 0.34;
      if (i === marked) { ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 3; ctx.strokeRect(x - u * 0.46, y - u * 0.46, u * 0.92, u * 0.92); }
      if (cell.t === 'wall') { ctx.fillStyle = '#39406a'; ctx.strokeStyle = '#8a93c8'; ctx.lineWidth = 2; ctx.fillRect(x - k, y - k, k * 2, k * 2); ctx.strokeRect(x - k, y - k, k * 2, k * 2); }
      else if (cell.t === 'crystal') {
        const on = result.lit.has(i);
        ctx.fillStyle = on ? '#00F5FF' : '#2a3568'; ctx.strokeStyle = '#00F5FF'; ctx.lineWidth = 2; ctx.shadowColor = '#00F5FF'; ctx.shadowBlur = on ? 18 : 0;
        ctx.beginPath(); ctx.moveTo(x, y - k); ctx.lineTo(x + k * 0.8, y); ctx.lineTo(x, y + k); ctx.lineTo(x - k * 0.8, y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
      } else {
        const up = cell.o === '/' ? 1 : -1;
        ctx.fillStyle = cell.fixed ? 'rgba(130,140,180,.3)' : 'rgba(157,78,221,.3)';
        ctx.fillRect(x - u * 0.42, y - u * 0.42, u * 0.84, u * 0.84);
        ctx.strokeStyle = cell.fixed ? '#aab2d8' : cell.t === 'split' ? '#FFD166' : '#fff'; ctx.lineWidth = Math.max(3, u * 0.11);
        ctx.beginPath(); ctx.moveTo(x - k, y + k * up); ctx.lineTo(x + k, y - k * up);
        if (cell.t === 'split') { ctx.moveTo(x - k, y + k * up - u * 0.14); ctx.lineTo(x + k, y - k * up - u * 0.14); }
        ctx.stroke();
        if (cell.fixed) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, u * 0.07, 0, 7); ctx.fill(); }
      }
    });
  }
  const snapshot = () => ({ row: p.row, cells: p.cells.map(c => c && Object.assign({}, c)), boards: state.boards });
  function check() {
    if (Laser.trace(p).done) {
      const [x, y] = center(board); FX.burst(x, y, '#00F5FF', 40);
      if (isScoreAttack(cfg)) return nextBoard(S, state, fresh, draw, cfg.mirrors * 80);
      S.addScore(cfg.mirrors * 120 + (S.moves || 0) * 15);
      return S.win(starsFor(S.moves / cfg.moves));
    }
    if (S.moves === 0) S.outOfMoves('No turns left');
  }
  const flip = v => { v.o = v.o === '/' ? '\\' : '/'; };
  function press(r, c) {
    if (state.busy || S.locked()) return;
    if (armed) {
      S.checkpoint(); armed = false; board.classList.remove('armed'); S.bombUsed(); A('bomb'); S.shake();
      for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) {
        const v = y >= 0 && x >= 0 && y < n && x < n && p.cells[y * n + x];
        if (v && v.t === 'wall') p.cells[y * n + x] = null;
        else if (v && v.sol && !v.decoy) { v.o = v.sol; v.fixed = true; }
      }
      draw(); return check();
    }
    const cell = p.cells[r * n + c];
    if (!cell || (cell.t !== 'mirror' && cell.t !== 'split')) return;
    if (cell.fixed) return S.toast('That mirror is locked');
    S.checkpoint(); flip(cell); marked = -1; A('move'); S.useMove(); draw(); check();
  }
  board.addEventListener('pointerdown', e => {
    e.preventDefault();
    const box = board.getBoundingClientRect(), u = box.width / (n + 1);
    const c = Math.floor((e.clientX - box.left - u / 2) / u), r = Math.floor((e.clientY - box.top - u / 2) / u);
    if (r >= 0 && c >= 0 && r < n && c < n) press(r, c);
  });
  const at = [0, 0];
  keyboard(board, 'Laser board', (dr, dc) => { at[0] = clamp(at[0] + dr, n); at[1] = clamp(at[1] + dc, n); const s = 100 / (n + 1); return [(at[1] + 0.5) * s, (at[0] + 0.5) * s, s, s]; }, () => press(at[0], at[1]));
  fresh(); draw();
  return {
    busy: () => state.busy,
    save: snapshot,
    restore(s) { p = { n, row: s.row, cells: s.cells.map(c => c && Object.assign({}, c)) }; state.boards = s.boards; marked = -1; draw(); },
    hint() {
      const i = p.cells.findIndex(v => v && v.sol && !v.decoy && v.o !== v.sol);
      if (i < 0) return false;
      S.checkpoint(); p.cells[i].o = p.cells[i].sol; p.cells[i].fixed = true; marked = i; A('match', 2); draw(); check(); return true;
    },
    shuffle() { S.checkpoint(); fresh(); draw(); return true; },
    bomb() { armed = true; board.classList.add('armed'); S.toast('Tap to fix mirrors and break walls in a 3×3 area'); return true; },
    disarm() { armed = false; board.classList.remove('armed'); },
    resize() { fit(S.stage, board, 1, 0, 560); draw(); },
    destroy() {}
  };
}
