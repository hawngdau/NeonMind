/* node tests/gameplay/balance.js [runs] — simulates every Neon Match and Block Master campaign level with a
   careful bot and a casual bot, without boosters. Writes docs/BALANCE.md. Bots are not people. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NM, ok, done } from '../harness.js';
const { Levels, Logic } = NM, { Match, Blocks } = Logic;
const RUNS = +process.argv[2] || 30;

function playMatch(cfg, seed, skill) {
  const R = Logic.rng(seed), n = cfg.size, g = Match.create(n, cfg.colors, R);
  const ice = Array.from({ length: n }, () => Array(n).fill(0));
  for (let b = 0; b < cfg.crates;) { const r = 2 + R.int(n - 2), c = R.int(n); if (g[r][c].c !== -2) { g[r][c].c = -2; b++; } }
  if (cfg.crates && !Match.moves(g).length) Match.reshuffle(g, R);
  for (let p = 0; p < cfg.ice;) { const r = 2 + R.int(n - 2), c = R.int(n); if (!ice[r][c]) { ice[r][c] = 1; p++; } }
  let score = 0, moves = cfg.moves, got = 0;
  const crates = () => g.flat().filter(t => t && t.c === -2).length;
  const clear = (cells, combo, made) => {
    const keep = new Map(made.map(m => [m.p.join(), m.s])), res = Match.expand(g, cells);
    res.cells.push(...Match.cratesBeside(g, res.cells));
    res.cells.forEach(([r, c]) => { const t = g[r][c]; if (!t) return; if (t.c === 0) got++; ice[r][c] = 0; const s = keep.get(r + ',' + c); if (s) { t.s = s; if (s === 'x') t.c = -1; } else g[r][c] = null; });
    score += res.cells.length * 10 * combo; Match.collapse(g, cfg.colors, R);
  };
  const done_ = () => score >= cfg.target && !ice.flat().some(Boolean) && !crates() && got >= cfg.collect;
  while (moves > 0 && !done_()) {
    let list = Match.moves(g); if (!list.length) { Match.reshuffle(g, R); list = Match.moves(g); }
    const value = ([a, b]) => {
      Match.swap(g, a, b);
      const v = Match.runs(g).reduce((s, r) => s + r.cells.length + r.cells.filter(([y, x]) => ice[y][x]).length * 4 +
        Match.cratesBeside(g, r.cells).length * 4 + (cfg.collect && g[r.cells[0][0]][r.cells[0][1]].c === 0 ? 3 : 0), 0);
      Match.swap(g, a, b); return v + R() * 2;
    };
    const [a, b] = R() < skill ? list.map(m => [value(m), m]).sort((x, y) => y[0] - x[0])[0][1] : R.pick(list);
    Match.swap(g, a, b); moves--;
    const ta = g[a[0]][a[1]], tb = g[b[0]][b[1]];
    let combo = 1, prefer = [b, a];
    if (ta.s === 'x' || tb.s === 'x') {
      const other = ta.s === 'x' ? tb : ta, cells = [];
      g.forEach((row, r) => row.forEach((t, c) => { if (t === ta || t === tb || (other.c >= 0 && t.c === other.c)) cells.push([r, c]); }));
      [ta, tb].forEach(t => { if (t.s === 'x') t.s = null; }); clear(cells, 1, []); combo = 2; prefer = [];
    }
    for (let runs = Match.runs(g); runs.length; runs = Match.runs(g)) { clear(runs.flatMap(r => r.cells), combo++, Match.specials(runs, prefer)); prefer = []; }
  }
  return done_();
}
function playBlocks(cfg, seed, skill) {
  const R = Logic.rng(seed), n = 8, b = Array.from({ length: n }, () => Array(n).fill(0));
  for (let p = 0; p < cfg.prefill;) { const r = 3 + R.int(n - 3), c = R.int(n); if (!b[r][c]) { b[r][c] = 6; p++; const f = Blocks.fullLines(b); if (f.rows.length || f.cols.length) { b[r][c] = 0; p--; } } }
  let gems = [];
  while (gems.length < cfg.gems) { const i = R.int(64); if (!gems.includes(i) && !b[Math.floor(i / 8)][i % 8]) gems.push(i); }
  let tray = Blocks.tray(b, cfg.pieceTier, R), lines = 0, moves = cfg.moves;
  while (moves > 0 && (lines < cfg.lines || gems.length)) {
    let m = Blocks.best(b, tray); if (!m) return false;
    if (R() >= skill) {
      const all = tray.flatMap((p, idx) => p ? Blocks.spots(b, Blocks.SHAPES[p.shape]).map(([r, c]) => ({ idx, r, c })) : []);
      m = R.pick(all);
    }
    Blocks.cellsOf(Blocks.SHAPES[tray[m.idx].shape]).forEach(([y, x]) => { b[m.r + y][m.c + x] = 1; });
    tray[m.idx] = null; moves--;
    const f = Blocks.fullLines(b); lines += f.rows.length + f.cols.length;
    const gone = new Set();
    f.rows.forEach(r => { for (let c = 0; c < 8; c++) gone.add(r * 8 + c); });
    f.cols.forEach(c => { for (let r = 0; r < 8; r++) gone.add(r * 8 + c); });
    gone.forEach(i => { b[Math.floor(i / 8)][i % 8] = 0; });
    gems = gems.filter(i => !gone.has(i));
    if (tray.every(x => !x)) tray = Blocks.tray(b, cfg.pieceTier, R);
  }
  return lines >= cfg.lines && !gems.length;
}
const rows = [];
for (let id = 1; id <= Levels.COUNT; id++) {
  const cfg = Levels.level(id);
  if (cfg.mode !== 'match' && cfg.mode !== 'blocks') continue;
  const play = cfg.mode === 'match' ? playMatch : playBlocks, rate = skill => {
    let wins = 0; for (let t = 0; t < RUNS; t++) wins += play(cfg, cfg.seed + t * 17, skill) ? 1 : 0;
    return Math.round(wins / RUNS * 100);
  };
  rows.push({ id, mode: cfg.mode, boss: cfg.boss, special: cfg.special, careful: rate(1), casual: rate(0.4) });
}
const avg = (list, k) => list.length ? Math.round(list.reduce((s, r) => s + r[k], 0) / list.length) : 0;
let md = '# Balance simulation\n\nWin rate without boosters, ' + RUNS + ' runs per level. The careful bot always takes its best-looking move; the casual bot does so 40% of the time and otherwise moves at random. Neither plans ahead, so treat these as relative difficulty, not as predictions for people.\n';
for (const mode of ['match', 'blocks']) {
  md += `\n## ${Levels.INFO[mode].name}\n\n| World | Careful | Casual | Lowest careful |\n|---|---|---|---|\n`;
  Levels.WORLDS.forEach((w, i) => {
    const list = rows.filter(r => r.mode === mode && Levels.worldOf(r.id) === i), low = list.slice().sort((a, b) => a.careful - b.careful)[0];
    md += `| ${w.name} | ${avg(list, 'careful')}% | ${avg(list, 'casual')}% | level ${low.id}: ${low.careful}% |\n`;
  });
}
const hard = rows.filter(r => r.careful < 25);
md += `\n## Bottlenecks (careful bot under 25%)\n\n${hard.length ? hard.map(r => `- Level ${r.id} (${r.mode}${r.boss ? ', boss' : ''}${r.special ? ', ' + r.special : ''}): ${r.careful}%`).join('\n') : 'None.'}\n`;
fs.writeFileSync(fileURLToPath(new URL('../../docs/BALANCE.md', import.meta.url)), md);
console.log(md);
rows.forEach(r => ok(r.careful >= (r.boss || r.special ? 10 : 20), `level ${r.id} (${r.mode}) careful bot wins only ${r.careful}%`));
done('balance');
