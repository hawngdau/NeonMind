import { A, COLORS, el, center, fit, keyboard } from '../kit.js';
import { FX } from '../../components/fx.js';
import { Flow } from '../flow/rules.js';

/* =================== Light Logic =================== */
function flowMode(S, geo) {
  const cfg = S.cfg, ratio = geo.width / geo.height;
  let solution, walls, rings, paths, gone, boards = 0, busy = false, armed = false, active = null, before = null, hintUsed = false, flash = -1;
  const board = el('div', 'board flow ' + geo.kind, S.stage), canvas = el('canvas', '', board), ctx = canvas.getContext('2d');
  function fresh() {
    const built = Flow.build(geo, cfg, S.rand);
    solution = built.paths; walls = built.walls; rings = built.waypoints;
    paths = solution.map(() => []); gone = solution.map(() => false);
  }
  const ends = i => [solution[i][0], solution[i][solution[i].length - 1]];
  const endOwner = cell => solution.findIndex((_, i) => !gone[i] && ends(i).includes(cell));
  const pathOwner = cell => paths.findIndex(p => p.includes(cell));
  const joined = i => { const p = paths[i]; if (p.length < 2) return false; const [a, b] = ends(i); return (p[0] === a && p[p.length - 1] === b) || (p[0] === b && p[p.length - 1] === a); };
  const connected = i => joined(i) && (rings[i] === undefined || paths[i].includes(rings[i]));
  const count = () => paths.filter((_, i) => !gone[i] && connected(i)).length;
  const total = () => gone.filter(g => !g).length;
  const fillRatio = () => new Set(paths.flat()).size / (geo.count - walls.length);
  function progress() {
    S.progress('Pairs ' + count() + ' / ' + total() + '  ·  Filled ' + Math.round(fillRatio() * 100) + '%', total() ? count() / total() : 0);
  }
  const unit = () => board.clientWidth / geo.width;
  const xy = cell => { const u = unit(); return [geo.pos[cell][0] * u, geo.pos[cell][1] * u]; };
  const onScreen = cell => { const b = board.getBoundingClientRect(), [x, y] = xy(cell); return [b.left + x, b.top + y]; };
  function shape(cell, inset) {
    const u = unit(), [x, y] = xy(cell);
    ctx.beginPath();
    if (geo.kind === 'square') ctx.rect(x - u / 2 + inset, y - u / 2 + inset, u - inset * 2, u - inset * 2);
    else for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6, rad = u - inset; ctx[k ? 'lineTo' : 'moveTo'](x + rad * Math.cos(a), y + rad * Math.sin(a)); }
    ctx.closePath();
  }
  function draw() {
    const W = board.clientWidth, H = board.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1), u = unit();
    if (!W) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    for (let cell = 0; cell < geo.count; cell++) {
      shape(cell, 1.5);
      const wall = walls.includes(cell), owner = paths.findIndex(p => p.includes(cell));
      ctx.fillStyle = wall ? '#39406a' : owner >= 0 ? COLORS[owner % 9 % 8] + '30' : 'rgba(150,170,255,.07)';
      ctx.fill(); ctx.strokeStyle = wall ? '#8a93c8' : 'rgba(160,180,255,.2)'; ctx.lineWidth = 1; ctx.stroke();
      if (wall) { const [x, y] = xy(cell); ctx.beginPath(); const k = u * 0.22; ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.lineWidth = 3; ctx.stroke(); }
    }
    const thick = geo.kind === 'hex' ? 0.5 : 0.3, dot = geo.kind === 'hex' ? 0.55 : 0.32;
    paths.forEach((p, i) => {
      if (!p.length) return;
      ctx.strokeStyle = hueOf(i); ctx.lineWidth = u * thick; ctx.lineCap = ctx.lineJoin = 'round';
      ctx.shadowColor = hueOf(i); ctx.shadowBlur = 10;
      ctx.beginPath(); p.forEach((cell, k) => { const [x, y] = xy(cell); ctx[k ? 'lineTo' : 'moveTo'](x, y); }); ctx.stroke();
      ctx.shadowBlur = 0;
    });
    rings.forEach((cell, i) => {
      if (cell === undefined || gone[i]) return;
      const [x, y] = xy(cell);
      ctx.strokeStyle = paths[i].includes(cell) ? '#fff' : hueOf(i); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, u * dot * 0.8, 0, 7); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '700 ' + Math.round(u * dot * 0.8) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + 1);
    });
    solution.forEach((_, i) => {
      if (gone[i]) return;
      ends(i).forEach(cell => {
        const [x, y] = xy(cell);
        ctx.shadowColor = hueOf(i); ctx.shadowBlur = i === flash ? 30 : 14; ctx.fillStyle = hueOf(i);
        ctx.beginPath(); ctx.arc(x, y, u * dot * (i === flash ? 1.25 : 1), 0, 7); ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = '#080B18'; ctx.font = '700 ' + Math.round(u * dot) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), x, y + 1); /* numbers help colour-blind players */
      });
    });
  }
  function cellAt(px, py) {
    const b = board.getBoundingClientRect(), u = unit(), x = (px - b.left) / u, y = (py - b.top) / u;
    let best = -1, dist = geo.kind === 'hex' ? 1 : 0.75;
    geo.pos.forEach(([cx, cy], i) => { const d = Math.hypot(cx - x, cy - y); if (d < dist) { dist = d; best = i; } });
    return best;
  }
  function check() {
    if (count() === total()) {
      const full = fillRatio() > 0.999;
      if (cfg.kind === 'timed' || cfg.kind === 'endless') {
        boards++; S.addScore(cfg.pairs * 100 + Math.round(fillRatio() * 200)); A('reward'); S.toast('Board ' + boards + ' solved');
        busy = true; S.wait(600).then(() => { fresh(); busy = false; S.clearHistory(); draw(); progress(); });
        return;
      }
      S.addScore(total() * 100 + Math.round(fillRatio() * 500) + (S.moves || 0) * 20);
      return S.win(full && !hintUsed ? 3 : fillRatio() >= 0.75 ? 2 : 1);
    }
    if (S.moves !== null && S.moves <= 0) S.outOfMoves('No strokes left');
  }
  function extend(target) {
    let guard = geo.count;
    const far = c => Math.hypot(geo.pos[c][0] - geo.pos[target][0], geo.pos[c][1] - geo.pos[target][1]);
    while (active !== null && guard--) {
      const p = paths[active], head = p[p.length - 1];
      if (head === target) return;
      const next = geo.nb[head].reduce((best, c) => best === -1 || far(c) < far(best) ? c : best, -1);
      if (far(next) >= far(head) - 0.01 || walls.includes(next)) return;
      const back = p.indexOf(next);
      if (back >= 0) { p.length = back + 1; continue; }
      if (joined(active)) return;
      const dot = endOwner(next);
      if (dot >= 0 && dot !== active) return;
      const other = pathOwner(next);
      if (other >= 0) paths[other].length = paths[other].indexOf(next); /* cut, never overlap */
      if (other >= 0 && paths[other].length < 2) paths[other] = [];
      p.push(next); A('move');
      if (connected(active)) { A('match', count()); const [x, y] = onScreen(next); FX.burst(x, y, hueOf(active), 18); }
      else if (joined(active)) S.toast('That line has to pass through ring ' + (active + 1));
    }
  }
  const snapshot = () => ({ paths: paths.map(p => p.slice()), gone: gone.slice(), solution, walls, rings, boards });
  board.addEventListener('pointerdown', e => {
    e.preventDefault();
    const cell = cellAt(e.clientX, e.clientY);
    if (cell >= 0 && press(cell)) { try { board.setPointerCapture(e.pointerId); } catch (_) {} }
  });
  board.addEventListener('pointermove', e => {
    if (active === null || S.locked()) return;
    const cell = cellAt(e.clientX, e.clientY);
    if (cell < 0) return;
    extend(cell); draw(); progress();
  });
  let cursorCell = 0;
  const cellBox = cell => { const [x, y] = geo.pos[cell], s = geo.kind === 'hex' ? 1.4 : 1; return [(x - s / 2) / geo.width * 100, (y - s / 2) / geo.height * 100, s / geo.width * 100, s / geo.height * 100]; };
  function step(dr, dc) {
    if (dr || dc) {
      /* nearest neighbour that lies in the pressed direction */
      const [x, y] = geo.pos[cursorCell];
      let best = -1, score = Infinity;
      geo.nb[cursorCell].forEach(c => {
        const vx = geo.pos[c][0] - x, vy = geo.pos[c][1] - y, along = vx * dc + vy * dr, across = Math.abs(vx * dr - vy * dc);
        if (along > 0.1 && across - along < score) { score = across - along; best = c; }
      });
      if (best >= 0) { cursorCell = best; if (active !== null && !S.locked()) { extend(best); draw(); progress(); } }
    }
    return cellBox(cursorCell);
  }
  function press(cell) {
    if (busy || S.locked() || active !== null) return false;
    const dot = endOwner(cell);
    if (armed) {
      const i = dot >= 0 ? dot : pathOwner(cell);
      if (i < 0) { S.toast('Tap a light or a line'); return false; }
      S.checkpoint(); armed = false; board.classList.remove('armed'); S.bombUsed(); A('bomb'); S.shake();
      ends(i).forEach(c => { const [x, y] = onScreen(c); FX.burst(x, y, hueOf(i), 20); });
      gone[i] = true; paths[i] = []; draw(); progress(); check(); return false;
    }
    const owner = pathOwner(cell);
    if ((dot < 0 && owner < 0) || (S.moves !== null && S.moves <= 0)) return false;
    before = snapshot();
    if (dot >= 0) { active = dot; paths[dot] = [cell]; }
    else { active = owner; paths[owner].length = paths[owner].indexOf(cell) + 1; }
    A('click'); draw(); progress();
    return true;
  }
  keyboard(board, 'Path board. Enter starts and ends a line', step, () => { if (active !== null) finish(); else press(cursorCell); });
  const finish = () => {
    if (active === null) return;
    if (paths[active].length < 2) paths[active] = [];
    active = null;
    const changed = JSON.stringify(before.paths) !== JSON.stringify(paths);
    if (changed) { S.checkpoint(before); S.useMove(); }
    draw(); progress();
    if (changed) check();
  };
  board.addEventListener('pointerup', finish);
  board.addEventListener('pointercancel', finish);
  board.addEventListener('lostpointercapture', finish);
  fresh(); progress();
  return {
    busy: () => busy || active !== null,
    save: snapshot,
    restore(s) { paths = s.paths.map(p => p.slice()); gone = s.gone.slice(); solution = s.solution; walls = s.walls; rings = s.rings; boards = s.boards; active = null; draw(); progress(); },
    hint() {
      const same = (a, b) => a.join() === b.join() || a.join() === b.slice().reverse().join();
      const i = solution.findIndex((s, k) => !gone[k] && !same(paths[k], s));
      if (i < 0) return false;
      S.checkpoint(); hintUsed = true;
      const used = new Set(solution[i]);
      paths = paths.map((p, k) => k !== i && p.some(c => used.has(c)) ? [] : p);
      paths[i] = solution[i].slice(); flash = i; draw(); progress();
      S.wait(700).then(() => { flash = -1; draw(); check(); });
      return true;
    },
    shuffle() { S.checkpoint(); fresh(); draw(); progress(); return true; },
    disarm() { armed = false; board.classList.remove('armed'); },
    bomb() { if (total() <= 1) return false; armed = true; board.classList.add('armed'); S.toast('Tap a light to remove that pair'); return true; },
    resize() { fit(S.stage, board, ratio); draw(); },
    destroy() {}
  };
}

const hueOf = i => COLORS[i % COLORS.length];
export const logic = S => flowMode(S, Flow.square(S.cfg.size));
export const hex = S => flowMode(S, Flow.hex(S.cfg.size));
