import { isScoreAttack } from '../shared.js';
import { A, el, center } from '../kit.js';
import { FX } from '../../components/fx.js';
import { Shift } from '../shift/rules.js';

export function sequence(S) {
  const cfg = S.cfg, state = { boards: 0, busy: false };
  let q, hidden = new Set(), round = 0;
  const wrap = el('div', 'seqwrap', S.stage);
  el('p', 'rule', wrap).textContent = 'What number comes next?';
  const terms = el('div', 'board terms', wrap), choices = el('div', 'choices', wrap);
  const fresh = () => { q = Shift.sequence(cfg.level, S.rand); hidden = new Set(); };
  function draw() {
    terms.innerHTML = ''; choices.innerHTML = '';
    q.terms.forEach(v => { el('span', '', terms).textContent = v; });
    el('span', 'ask', terms).textContent = '?';
    q.choices.forEach(v => {
      const b = el('button', 'choice', choices); b.type = 'button'; b.textContent = v; b.dataset.v = v; b.disabled = hidden.has(v);
    });
    if (isScoreAttack(cfg)) S.progress('Solved ' + round, 0);
    else S.progress('Sequence ' + Math.min(round + 1, cfg.rounds) + ' / ' + cfg.rounds, round / cfg.rounds);
  }
  const snapshot = () => ({ q, hidden: [...hidden], round });
  function press(v, button) {
    if (state.busy || S.locked()) return;
    S.checkpoint();
    if (v !== q.answer) {
      hidden.add(v); A('error'); S.shake(); S.mistake(); S.useMove(); S.toast('Not that one'); draw();
      if (S.moves === 0) S.outOfMoves('No tries left');
      return;
    }
    const [x, y] = center(button); FX.burst(x, y, '#00F5FF', 18); A('match', round);
    round++; S.addScore(150 + cfg.level * 50, x, y);
    if (!isScoreAttack(cfg) && round >= cfg.rounds) { draw(); return S.win(S.mistakes === 0 ? 3 : S.mistakes === 1 ? 2 : 1); }
    state.busy = true; S.wait(350).then(() => { fresh(); state.busy = false; S.clearHistory(); draw(); });
  }
  choices.addEventListener('click', e => { const b = e.target.closest('.choice'); if (b && !b.disabled) press(+b.dataset.v, b); });
  /* removes one wrong answer; never the right one */
  function strike(count) {
    const wrong = q.choices.filter(v => v !== q.answer && !hidden.has(v));
    if (wrong.length === 0) return false;
    S.checkpoint(); wrong.slice(0, count).forEach(v => hidden.add(v)); draw(); return true;
  }
  fresh(); draw();
  return {
    busy: () => state.busy,
    save: snapshot,
    restore(s) { q = s.q; hidden = new Set(s.hidden); round = s.round; draw(); },
    hint() { return strike(1); },
    shuffle() { S.checkpoint(); fresh(); draw(); return true; },
    bomb() { if (!strike(2)) return false; A('bomb'); S.bombUsed(); return true; },
    disarm() {},
    resize() {},
    destroy() {}
  };
}
