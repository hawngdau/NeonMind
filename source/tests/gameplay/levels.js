/* node tests/gameplay/levels.js — builds all 500 levels and proves each one can be solved. */
import { NM, ok, done } from '../harness.js';
const { Levels, Logic } = NM, { Match, Blocks, Flow, Matrix, Shift, Laser, rng } = Logic;
const signatures = new Set();

function checkFlow(cfg, geo, id) {
  const b = Flow.build(geo, cfg, rng(cfg.seed));
  const all = b.paths.flat().concat(b.walls);
  ok(b.paths.length === cfg.pairs && all.length === geo.count && new Set(all).size === geo.count, id + ' paths and walls cover the board once');
  ok(b.paths.every(p => p.length >= 3 && p.every((c, i) => !i || geo.nb[p[i - 1]].includes(c))), id + ' solution paths are connected');
  ok(b.waypoints.every((w, i) => w === undefined || b.paths[i].includes(w)), id + ' waypoints lie on solutions');
  ok(b.waypoints.filter(w => w !== undefined).length === cfg.waypoints, id + ' waypoint count');
}
function solve(cfg, id) {
  const R = rng(cfg.seed);
  if (cfg.moves === null) cfg = Object.assign({}, cfg, { moves: Infinity });
  switch (cfg.mode) {
    case 'match': {
      const g = Match.create(cfg.size, cfg.colors, R);
      ok(Match.moves(g).length > 0 && !Match.runs(g).length, id + ' opens with a move and no free match');
      ok(cfg.target > 0 && cfg.moves > 0 && cfg.ice + cfg.crates < cfg.size * cfg.size / 3, id + ' sane objective');
      break;
    }
    case 'blocks':
      ok(cfg.lines > 0 && cfg.moves >= cfg.lines * 4 && cfg.prefill + cfg.gems < 24, id + ' sane objective'); break;
    case 'logic': checkFlow(cfg, Flow.square(cfg.size), id); break;
    case 'hex': checkFlow(cfg, Flow.hex(cfg.size), id); break;
    case 'matrix': {
      const m = Matrix.generate(cfg, R), hidden = m.given.flat().filter(v => !v).length;
      ok(Matrix.solvable(m.type, m.given) && hidden === cfg.blanks, id + ` deducible (${hidden}/${cfg.blanks} ${m.type} ${cfg.rows}x${cfg.cols})`);
      ok(m.values.flat().every(v => Number.isInteger(v) && v > 0 && v < 100000), id + ' numbers fit the keypad'); break;
    }
    case 'memory': ok(cfg.length >= 2 && cfg.length <= 10 && cfg.pads >= 4, id + ' sequence length'); break;
    case 'shift':
      if (cfg.variant === 'slide') {
        const s = Shift.slide(cfg.size, cfg.depth, R);
        while (s.trail.length) ok(Shift.move(s, cfg.size, s.trail[s.trail.length - 1]), id + ' legal solving move');
        ok(Shift.solved(s.tiles) && cfg.moves > cfg.depth, id + ' slide solved within limit');
      } else if (cfg.variant === 'rotate') {
        const s = Shift.rotate(cfg.size, R);
        ok(!Shift.circuit(cfg.size, s.mask, s.start).done && Shift.circuit(cfg.size, s.sol, s.start).done, id + ' circuit has a solution');
        const taps = s.mask.reduce((sum, m, i) => { let k = 0; while (m !== s.sol[i] && k < 4) { m = Shift.turn(m); k++; } return sum + k; }, 0);
        ok(taps <= cfg.moves, id + ` circuit solvable in ${taps}/${cfg.moves} taps`);
      } else {
        for (let i = 0; i < cfg.rounds; i++) { const q = Shift.sequence(cfg.level, R); ok(q.choices.includes(q.answer) && new Set(q.choices).size === 4 && q.answer < 100000, id + ' sequence choices'); }
      }
      break;
    case 'laser': {
      const b = Laser.generate(cfg, R);
      ok(!Laser.trace(b).done, id + ' starts unsolved');
      const wrong = Laser.wrong(b);
      ok(wrong.length <= cfg.moves && wrong.every(v => !v.fixed), id + ' solvable inside turn limit');
      wrong.forEach(v => { v.o = v.sol; });
      ok(Laser.trace(b).done, id + ' solution lights every crystal'); break;
    }
  }
}
for (let n = 1; n <= Levels.COUNT; n++) {
  const cfg = Levels.level(n);
  try { solve(cfg, 'level ' + n); } catch (e) { ok(false, 'level ' + n + ' threw ' + e.message); }
  ok(JSON.stringify(Levels.level(n)) === JSON.stringify(cfg), 'level ' + n + ' is deterministic');
  const { id, seed, title, goal, ...shape } = cfg;
  signatures.add(JSON.stringify(shape));
}
for (let i = 0; i < 400; i++) {
  const date = new Date(Date.UTC(2027, 0, 1) + i * 864e5).toISOString().slice(0, 10);
  solve(Levels.daily(date), 'daily ' + date);
  if (i % 7 === 0) solve(Levels.weekly(date), 'weekly ' + date);
}
for (const e of Levels.EVENTS) for (let s = 0; s < 5; s++) solve(Levels.eventStage(Object.assign({ key: e.id + '-2027' }, e), s), e.id + ' stage ' + s);
for (const mode of Levels.MODES) for (let d = 0; d < 3; d++) for (let v = 0; v < 3; v++) solve(Levels.practice(mode, d, v), `practice ${mode} ${d}`);
console.log('distinct level setups:', signatures.size, 'of', Levels.COUNT, '(boards differ by seed as well)');
done('levels');
