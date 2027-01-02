import { A, el, center } from '../kit.js';
import { FX } from '../../components/fx.js';
import { Matrix } from '../matrix/rules.js';

/* =================== Number Matrix =================== */
export function matrix(S) {
  const cfg = S.cfg;
  let puzzle, filled, sel = null, typed = '', armed = false, busy = false, solved = 0;
  const wrap = el('div', 'matrixwrap', S.stage);
  const rule = el('p', 'rule', wrap), board = el('div', 'board matrix', wrap), pad = el('div', 'numpad', wrap);
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].forEach(k => {
    const btn = el('button', k === 'OK' ? 'ok' : '', pad); btn.type = 'button'; btn.textContent = k; btn.dataset.k = k;
  });
  const scoreAttack = cfg.kind === 'timed' || cfg.kind === 'endless';
  function fresh() {
    const c = Object.assign({}, cfg);
    if (scoreAttack) c.type = ['step', 'sum', 'double', 'fib'][solved % 4];
    puzzle = Matrix.generate(c, S.rand); filled = puzzle.given.map(r => r.slice()); sel = null; typed = '';
    selectNext();
  }
  function selectNext() {
    sel = null; typed = '';
    for (let r = 0; r < filled.length && !sel; r++) for (let c = 0; c < filled[0].length; c++) if (!filled[r][c]) { sel = [r, c]; break; }
  }
  const left = () => filled.flat().filter(v => !v).length;
  const blanks = () => puzzle.given.flat().filter(v => !v).length;
  function render() {
    const rows = filled.length, cols = filled[0].length;
    rule.textContent = Matrix.RULES[puzzle.type];
    board.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)';
    board.innerHTML = '';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cell = el('button', 'num', board); cell.type = 'button'; cell.dataset.r = r; cell.dataset.c = c;
      const isSel = sel && sel[0] === r && sel[1] === c;
      if (puzzle.type === 'sum' && (r === rows - 1 || c === cols - 1)) cell.classList.add('total');
      if (!puzzle.given[r][c]) cell.classList.add(filled[r][c] ? 'solved' : 'blank');
      if (isSel) cell.classList.add('sel');
      const text = filled[r][c] ? String(puzzle.values[r][c]) : isSel && typed ? typed : '?';
      cell.textContent = text;
      if (text.length > 3) cell.classList.add('long');
    }
  }
  function progress() { S.progress('Found ' + (blanks() - left()) + ' / ' + blanks(), blanks() ? 1 - left() / blanks() : 0); }
  function reveal(r, c) {
    filled[r][c] = true;
    const node = board.children[r * filled[0].length + c], [x, y] = center(node);
    FX.burst(x, y, '#00F5FF', 14); S.addScore(50 * cfg.scale, x, y);
  }
  function after() {
    if (sel && filled[sel[0]][sel[1]]) selectNext();
    render(); progress();
    if (left()) return;
    if (scoreAttack) {
      solved++; A('reward'); busy = true;
      S.wait(600).then(() => { fresh(); busy = false; S.clearHistory(); render(); progress(); });
    } else { const miss = S.mistakes; S.win(miss === 0 ? 3 : miss === 1 ? 2 : 1); }
  }
  function press(k) {
    if (busy || S.locked() || !sel) return;
    if (k === '⌫') { typed = typed.slice(0, -1); A('click'); return render(); }
    if (k !== 'OK') { if (typed.length < 5) typed += k; A('click'); return render(); }
    if (!typed) return S.toast('Type a number first');
    const [r, c] = sel;
    S.checkpoint();
    if (+typed === puzzle.values[r][c]) { A('match', blanks() - left()); reveal(r, c); typed = ''; after(); }
    else {
      const off = +typed < puzzle.values[r][c] ? 'higher' : 'lower';
      typed = ''; A('error'); S.shake(); S.mistake(); S.useMove(); S.toast('Not quite. Try ' + off + '.'); render();
      if (S.moves <= 0) S.outOfMoves('No tries left');
    }
  }
  pad.addEventListener('click', e => { const b = e.target.closest('button'); if (b) press(b.dataset.k); });
  board.addEventListener('click', e => {
    const b = e.target.closest('.num');
    if (!b || busy || S.locked()) return;
    const r = +b.dataset.r, c = +b.dataset.c;
    if (armed) {
      let any = false;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (filled[r + i] && filled[r + i][c + j] === false) any = true;
      if (!any) return S.toast('No empty cells around there');
      S.checkpoint(); armed = false; board.classList.remove('armed'); S.bombUsed(); A('bomb'); S.shake();
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (filled[r + i] && filled[r + i][c + j] === false) reveal(r + i, c + j);
      return after();
    }
    if (!filled[r][c]) { sel = [r, c]; typed = ''; A('click'); render(); }
  });
  const key = e => {
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('⌫');
    else if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); press('OK'); }
  };
  window.addEventListener('keydown', key);
  fresh(); render(); progress();
  return {
    busy: () => busy,
    save: () => ({ puzzle, filled: filled.map(r => r.slice()), sel: sel && sel.slice(), solved }),
    restore(s) { puzzle = s.puzzle; filled = s.filled.map(r => r.slice()); sel = s.sel; solved = s.solved; typed = ''; render(); progress(); },
    hint() {
      if (!sel) return false;
      S.checkpoint(); A('match', 3); reveal(sel[0], sel[1]); after(); return true;
    },
    shuffle() { S.checkpoint(); fresh(); render(); progress(); return true; },
    disarm() { armed = false; board.classList.remove('armed'); },
    bomb() { armed = true; board.classList.add('armed'); S.toast('Tap a cell to reveal the 3×3 around it'); return true; },
    resize() {
      const w = S.stage.clientWidth, h = S.stage.clientHeight, land = w > h * 1.05;
      wrap.classList.toggle('side', land);
      const rows = filled.length, cols = filled[0].length;
      const space = h - rule.offsetHeight - (land ? 16 : pad.offsetHeight + 24);
      /* cells are 1.25 times wider than tall */
      const width = Math.floor(Math.max(140, Math.min(land ? w - 172 : w, space * cols * 1.15 / rows, 460)));
      board.style.width = width + 'px';
    },
    destroy() { window.removeEventListener('keydown', key); }
  };
}
