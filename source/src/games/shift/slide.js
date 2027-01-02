import { isScoreAttack, starsFor, nextBoard } from '../shared.js';
import { A, el, fit } from '../kit.js';
import { Shift } from '../shift/rules.js';

export function slide(S) {
  const cfg = S.cfg, n = cfg.size, state = { boards: 0, busy: false };
  let p, hint = -1;
  const board = el('div', 'board slide', S.stage);
  board.style.gridTemplateColumns = board.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
  const cells = [...Array(n * n)].map((_, i) => { const b = el('button', 'qtile', board); b.type = 'button'; b.dataset.i = i; return b; });
  const fresh = () => { p = Shift.slide(n, cfg.depth, S.rand); hint = -1; };
  const home = () => p.tiles.filter((v, i) => v && v === i + 1).length;
  function draw() {
    cells.forEach((b, i) => {
      const v = p.tiles[i];
      b.textContent = v || ''; b.className = 'qtile' + (!v ? ' blank' : v === i + 1 ? ' home' : '') + (i === hint ? ' hint' : '');
      b.setAttribute('aria-label', v ? 'Tile ' + v : 'Empty');
    });
    S.progress('In place ' + home() + ' / ' + (n * n - 1), home() / (n * n - 1));
  }
  function press(i) {
    if (state.busy || S.locked()) return;
    const before = { tiles: p.tiles.slice(), trail: p.trail.slice() };
    if (!Shift.move(p, n, i)) return A('error');
    S.checkpoint({ p: before, boards: state.boards }); hint = -1; A('move'); S.useMove(); draw();
    if (Shift.solved(p.tiles)) {
      if (isScoreAttack(cfg)) return nextBoard(S, state, fresh, draw, cfg.depth * 30);
      S.addScore(cfg.depth * 40 + (S.moves || 0) * 10);
      return S.win(starsFor(S.moves / cfg.moves));
    }
    if (S.moves === 0) S.outOfMoves('No moves left');
  }
  board.addEventListener('pointerdown', e => { const b = e.target.closest('.qtile'); if (b) { e.preventDefault(); press(+b.dataset.i); } });
  board.addEventListener('keydown', e => { const b = e.target.closest('.qtile'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); press(+b.dataset.i); } });
  fresh(); draw();
  return {
    busy: () => state.busy,
    save: () => ({ p: { tiles: p.tiles.slice(), trail: p.trail.slice() }, boards: state.boards }),
    restore(s) { p = { tiles: s.p.tiles.slice(), trail: s.p.trail.slice() }; state.boards = s.boards; hint = -1; draw(); },
    hint() { if (!p.trail.length) return false; hint = p.trail[p.trail.length - 1]; draw(); return true; },
    shuffle() { S.checkpoint(); fresh(); draw(); return true; },
    bomb() { return false; },
    disarm() {},
    resize() { fit(S.stage, board, 1, 0, 460); },
    destroy() {}
  };
}
