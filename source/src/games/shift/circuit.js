import { isScoreAttack, nextBoard } from '../shared.js';
import { A, el, center, fit } from '../kit.js';
import { FX } from '../../components/fx.js';
import { Shift } from '../shift/rules.js';

export function rotate(S) {
  const cfg = S.cfg, n = cfg.size, state = { boards: 0, busy: false };
  let p, locked = new Set(), armed = false;
  const board = el('div', 'board circuit', S.stage);
  board.style.gridTemplateColumns = board.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
  const cells = [...Array(n * n)].map((_, i) => {
    const b = el('button', 'wire', board); b.type = 'button'; b.dataset.i = i; b.setAttribute('aria-label', 'Circuit tile ' + (i + 1));
    return b;
  });
  const ENDS = [[1, 50, 0], [2, 100, 50], [4, 50, 100], [8, 0, 50]];
  function art(mask, source) {
    const lines = ENDS.filter(([bit]) => mask & bit).map(([, x, y]) => 'M50 50L' + x + ' ' + y).join('');
    const leaf = [1, 2, 4, 8].includes(mask);
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + lines + '"/>' + (source ? '<rect x="30" y="30" width="40" height="40" rx="8"/>' : leaf ? '<circle cx="50" cy="50" r="19"/>' : '') + '</svg>';
  }
  const fresh = () => { p = Shift.rotate(n, S.rand); locked = new Set(); };
  function draw() {
    const { lit } = Shift.circuit(n, p.mask, p.start);
    cells.forEach((b, i) => {
      b.innerHTML = art(p.mask[i], i === p.start);
      b.className = 'wire' + (lit.has(i) ? ' lit' : '') + (locked.has(i) ? ' set' : '');
    });
    S.progress('Powered ' + lit.size + ' / ' + n * n, lit.size / (n * n));
  }
  const snapshot = () => ({ mask: p.mask.slice(), sol: p.sol, start: p.start, locked: [...locked], boards: state.boards });
  function check() {
    if (Shift.circuit(n, p.mask, p.start).done) {
      if (isScoreAttack(cfg)) return nextBoard(S, state, fresh, draw, n * n * 15);
      S.addScore(n * n * 25 + (S.moves || 0) * 10);
      const taps = cfg.moves - S.moves;
      return S.win(taps <= n * n * 1.7 ? 3 : taps <= n * n * 2.2 ? 2 : 1);
    }
    if (S.moves === 0) S.outOfMoves('No turns left');
  }
  function press(i) {
    if (state.busy || S.locked()) return;
    if (armed) {
      S.checkpoint(); armed = false; board.classList.remove('armed'); S.bombUsed(); A('bomb'); S.shake();
      const r = Math.floor(i / n), c = i % n;
      for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) {
        if (y < 0 || x < 0 || y >= n || x >= n) continue;
        const j = y * n + x; p.mask[j] = p.sol[j]; locked.add(j);
        const [px, py] = center(cells[j]); FX.burst(px, py, '#FF2E93', 4);
      }
      draw(); return check();
    }
    if (locked.has(i)) return S.toast('That tile is already set');
    S.checkpoint(); p.mask[i] = Shift.turn(p.mask[i]); A('move'); S.useMove(); draw(); check();
  }
  board.addEventListener('pointerdown', e => { const b = e.target.closest('.wire'); if (b) { e.preventDefault(); press(+b.dataset.i); } });
  board.addEventListener('keydown', e => { const b = e.target.closest('.wire'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); press(+b.dataset.i); } });
  fresh(); draw();
  return {
    busy: () => state.busy,
    save: snapshot,
    restore(s) { p = { mask: s.mask.slice(), sol: s.sol, start: s.start }; locked = new Set(s.locked); state.boards = s.boards; draw(); },
    hint() {
      const i = p.mask.findIndex((m, k) => m !== p.sol[k]);
      if (i < 0) return false;
      S.checkpoint(); p.mask[i] = p.sol[i]; locked.add(i); A('match', 2); draw();
      const [x, y] = center(cells[i]); FX.burst(x, y, '#FFD166', 12); check(); return true;
    },
    shuffle() { S.checkpoint(); fresh(); draw(); return true; },
    bomb() { armed = true; board.classList.add('armed'); S.toast('Tap to set the 3×3 area correctly'); return true; },
    disarm() { armed = false; board.classList.remove('armed'); },
    resize() { fit(S.stage, board, 1, 0, 520); },
    destroy() {}
  };
}
