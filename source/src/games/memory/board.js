import { A, COLORS, glyph, el, center, fit } from '../kit.js';
import { FX } from '../../components/fx.js';

/* =================== Memory Flash =================== */
export function memory(S) {
  const cfg = S.cfg;
  const scoreAttack = cfg.kind === 'timed' || cfg.kind === 'endless';
  const variant = cfg.variant || 'forward';
  let order = [], seq = [], at = 0, round = 0, showing = true, token = 0, removed = new Set(), armedNext = false;
  const wrap = el('div', 'memwrap', S.stage);
  const status = el('p', 'rule', wrap), board = el('div', 'board memory', wrap), dots = el('div', 'dots', wrap);
  const again = el('button', 'btn small', wrap); again.type = 'button'; again.textContent = 'Watch again';
  board.style.gridTemplateColumns = 'repeat(' + (cfg.pads === 4 ? 2 : 3) + ',1fr)';
  const pads = [];
  for (let i = 0; i < cfg.pads; i++) {
    const p = el('button', 'pad', board); p.type = 'button'; p.dataset.i = i; p.innerHTML = glyph(i);
    p.style.setProperty('--c', COLORS[i % 8]); p.setAttribute('aria-label', 'Symbol ' + (i + 1)); pads.push(p);
  }
  const length = () => cfg.length + (scoreAttack ? Math.min(round, 12) : round);
  function progress() {
    if (scoreAttack) return S.progress('Round ' + (round + 1) + '  ·  ' + length() + ' symbols', 0);
    S.progress('Round ' + Math.min(round + 1, cfg.rounds) + ' / ' + cfg.rounds, round / cfg.rounds);
  }
  function paint() {
    status.textContent = showing ? 'Watch closely' + (variant === 'reverse' ? ', then repeat it backwards' : variant === 'moving' ? ', the pads will move' : '') : variant === 'reverse' ? 'Your turn: last symbol first' : 'Your turn';
    dots.innerHTML = seq.map((_, i) => '<i class="' + (i < at ? 'on' : '') + '"></i>').join('');
    pads.forEach((p, i) => { p.disabled = removed.has(i); p.classList.remove('hint'); });
    again.disabled = showing;
  }
  const light = async (i, ms) => { pads[i].classList.add('lit'); A('pad', i); await S.wait(ms); pads[i].classList.remove('lit'); };
  async function show() {
    const mine = ++token;
    showing = true; at = 0; removed = new Set(); paint();
    await S.wait(600);
    for (const i of seq) {
      if (mine !== token) return;
      await light(i, cfg.speed * 0.7); await S.wait(cfg.speed * 0.3);
    }
    if (mine !== token) return;
    if (variant === 'moving') { S.rand.shuffle(order).forEach((v, i) => { pads[i].style.order = v; }); A('move'); await S.wait(350); if (mine !== token) return; }
    showing = false; paint();
  }
  const expected = k => variant === 'reverse' ? seq[seq.length - 1 - k] : seq[k];
  function next() {
    order = pads.map((_, i) => i); pads.forEach((p, i) => { p.style.order = i; });
    seq = []; for (let i = 0; i < length(); i++) seq.push(S.rand.int(cfg.pads));
    S.clearHistory(); progress(); show();
  }
  async function press(i) {
    if (showing || S.locked() || removed.has(i)) return;
    S.checkpoint();
    const good = expected(at) === i, [x, y] = center(pads[i]);
    light(i, 180);
    if (!good) {
      A('error'); S.shake(); S.mistake(); S.useMove(); S.toast('Wrong symbol, watch again');
      if (S.moves <= 0) { showing = true; return S.outOfMoves('No lives left'); }
      return show();
    }
    at++; FX.burst(x, y, COLORS[i % 8], 8); S.addScore(20, x, y); paint();
    if (at < seq.length) return;
    showing = true; round++; S.addScore(seq.length * 50); A('reward'); S.combo(round);
    await S.wait(500);
    if (!scoreAttack && round >= cfg.rounds) return S.win(S.mistakes === 0 ? 3 : S.mistakes === 1 ? 2 : 1);
    next();
  }
  board.addEventListener('pointerdown', e => { const b = e.target.closest('.pad'); if (b) { e.preventDefault(); press(+b.dataset.i); } });
  board.addEventListener('keydown', e => { const b = e.target.closest('.pad'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); press(+b.dataset.i); } });
  again.addEventListener('click', () => {
    if (showing || S.locked()) return;
    if (S.moves <= 1) return S.toast('Not enough lives to replay');
    S.useMove(); show();
  });
  next();
  return {
    busy: () => showing,
    save: () => ({ seq: seq.slice(), at, round, removed: [...removed] }),
    restore(s) { token++; seq = s.seq; at = s.at; round = s.round; removed = new Set(s.removed); showing = false; paint(); progress(); },
    hint() { if (showing) return false; pads[expected(at)].classList.add('hint'); A('pad', expected(at)); return true; },
    shuffle() { if (showing) return false; next(); return true; },
    bomb() {
      if (showing) return false;
      const need = new Set(seq.map((_, k) => expected(k)).slice(at));
      const spare = pads.map((_, i) => i).filter(i => !need.has(i) && !removed.has(i));
      if (!spare.length) { S.toast('Every symbol is still needed'); return false; }
      S.rand.shuffle(spare).slice(0, 3).forEach(i => { const [x, y] = center(pads[i]); FX.burst(x, y, '#FF2E93', 16); removed.add(i); });
      A('bomb'); paint(); S.bombUsed(); return true;
    },
    resize() { fit(S.stage, board, cfg.pads === 6 ? 1.5 : 1, 110, 440); },
    destroy() { token++; }
  };
}
