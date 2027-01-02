/* ---------- Laser Labyrinth ---------- */
export const Laser = {
  STEP: [[-1, 0], [0, 1], [1, 0], [0, -1]], /* up right down left */
  BOUNCE: { '/': [1, 0, 3, 2], '\\': [3, 2, 1, 0] },
  /* cells: null or { t: 'mirror' | 'split' | 'wall' | 'crystal', o, sol, fixed } */
  trace(b) {
    const n = b.n, lit = new Set(), seen = new Set(), segments = [], heads = [[b.row, -1, 1]];
    while (heads.length) {
      let [r, c, dir] = heads.pop();
      for (;;) {
        const y = r + this.STEP[dir][0], x = c + this.STEP[dir][1];
        if (y < 0 || x < 0 || y >= n || x >= n) { segments.push([r, c, r + this.STEP[dir][0] * 0.5, c + this.STEP[dir][1] * 0.5]); break; }
        segments.push([r, c, y, x]);
        const key = (y * n + x) * 4 + dir, cell = b.cells[y * n + x];
        if (seen.has(key)) break;
        seen.add(key); r = y; c = x;
        if (!cell) continue;
        if (cell.t === 'wall') break;
        if (cell.t === 'crystal') lit.add(y * n + x);
        else if (cell.t === 'mirror') dir = this.BOUNCE[cell.o][dir];
        else heads.push([r, c, this.BOUNCE[cell.o][dir]]);
      }
    }
    const total = b.cells.filter(v => v && v.t === 'crystal').length;
    return { lit, segments, total, done: lit.size === total };
  },
  /* Draw a beam first and put mirrors at its turns, so the solution exists by construction. */
  generate(cfg, rand) {
    for (let attempt = 0; attempt < 4000; attempt++) {
      const b = this.attempt(cfg, rand, attempt);
      if (b) return b;
    }
    throw new Error('laser board could not be built');
  },
  attempt(cfg, rand, tries) {
    const n = cfg.size, cells = new Array(n * n).fill(null), used = new Array(n * n).fill(false);
    const want = Math.max(2, cfg.mirrors - Math.floor(tries / 600));
    const row = rand.int(n), heads = [{ r: row, c: -1, dir: 1, turns: want }];
    let split = cfg.splitters || 0, placed = 0;
    while (heads.length) {
      let { r, c, dir, turns } = heads.shift(), free = [];
      for (;;) {
        const steps = 1 + rand.int(3);
        let ok = true;
        for (let s = 0; s < steps; s++) {
          const y = r + this.STEP[dir][0], x = c + this.STEP[dir][1];
          if (y < 0 || x < 0 || y >= n || x >= n || cells[y * n + x]) { ok = false; break; }
          r = y; c = x; if (!used[r * n + c]) free.push(r * n + c);
          if (s < steps - 1) used[r * n + c] = true;
        }
        if (!ok || c < 0) return null;
        const i = r * n + c;
        if (turns <= 0) {
          if (used[i] || cells[i]) return null;
          cells[i] = { t: 'crystal' }; used[i] = true; break;
        }
        if (used[i] || cells[i]) return null;
        const o = rand() < 0.5 ? '/' : '\\';
        used[i] = true; free.pop();
        if (split > 0 && turns <= want - 1) {
          split--; cells[i] = { t: 'split', o, sol: o };
          heads.push({ r, c, dir, turns: 0 });
        } else cells[i] = { t: 'mirror', o, sol: o };
        dir = this.BOUNCE[o][dir]; turns--; placed++;
      }
    }
    /* extra crystals on straight stretches */
    const open = [];
    used.forEach((u, i) => { if (u && !cells[i]) open.push(i); });
    const have = cells.filter(v => v && v.t === 'crystal').length;
    rand.shuffle(open).slice(0, Math.max(0, cfg.crystals - have)).forEach(i => { cells[i] = { t: 'crystal' }; });
    const spare = [];
    used.forEach((u, i) => { if (!u && !cells[i]) spare.push(i); });
    rand.shuffle(spare);
    spare.splice(0, cfg.walls || 0).forEach(i => { cells[i] = { t: 'wall' }; });
    spare.splice(0, cfg.decoys || 0).forEach(i => { const o = rand() < 0.5 ? '/' : '\\'; cells[i] = { t: 'mirror', o, sol: o, decoy: true }; });
    const board = { n, row, cells };
    if (!this.trace(board).done) return null;
    const movable = rand.shuffle(cells.filter(v => v && (v.t === 'mirror' || v.t === 'split') && !v.decoy));
    movable.splice(0, Math.min(cfg.fixed || 0, Math.max(0, movable.length - 2))).forEach(v => { v.fixed = true; });
    const flip = v => { v.o = v.o === '/' ? '\\' : '/'; };
    movable.forEach((v, i) => { if (i === 0 || rand() < 0.65) flip(v); });
    if (this.trace(board).done) return null;
    return board;
  },
  wrong: b => b.cells.filter(v => v && v.sol && !v.decoy && v.o !== v.sol)
};
