/* ---------- Neon Match ---------- */
let uid = 1;
const tile = (c, s) => ({ id: uid++, c, s: s || null });
export const Match = {
  tile,
  create(n, colors, rand) {
    let g;
    do {
      g = [];
      for (let r = 0; r < n; r++) {
        g.push([]);
        for (let c = 0; c < n; c++) {
          let k;
          do k = rand.int(colors);
          while ((c > 1 && g[r][c - 1].c === k && g[r][c - 2].c === k) || (r > 1 && g[r - 1][c].c === k && g[r - 2][c].c === k));
          g[r].push(tile(k));
        }
      }
    } while (!this.moves(g).length);
    return g;
  },
  runs(g) {
    const n = g.length, runs = [];
    for (const dir of ['h', 'v']) {
      for (let a = 0; a < n; a++) {
        let start = 0;
        const at = b => dir === 'h' ? g[a][b] : g[b][a];
        for (let b = 1; b <= n; b++) {
          const prev = at(start);
          if (b < n && prev && at(b) && prev.c >= 0 && at(b).c === prev.c) continue;
          if (b - start >= 3 && prev && prev.c >= 0) {
            const cells = [];
            for (let k = start; k < b; k++) cells.push(dir === 'h' ? [a, k] : [k, a]);
            runs.push({ dir, cells });
          }
          start = b;
        }
      }
    }
    return runs;
  },
  swap(g, a, b) { const t = g[a[0]][a[1]]; g[a[0]][a[1]] = g[b[0]][b[1]]; g[b[0]][b[1]] = t; },
  /* crates (c = -2) cannot be swapped; a clear next to one breaks it */
  isValid(g, a, b) {
    if (g[a[0]][a[1]].c === -2 || g[b[0]][b[1]].c === -2) return false;
    if (g[a[0]][a[1]].s === 'x' || g[b[0]][b[1]].s === 'x') return true;
    this.swap(g, a, b); const ok = this.runs(g).length > 0; this.swap(g, a, b);
    return ok;
  },
  moves(g) {
    const n = g.length, list = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (c + 1 < n && this.isValid(g, [r, c], [r, c + 1])) list.push([[r, c], [r, c + 1]]);
      if (r + 1 < n && this.isValid(g, [r, c], [r + 1, c])) list.push([[r, c], [r + 1, c]]);
    }
    return list;
  },
  /* Which special tiles the current runs create. prefer = cells the player just swapped. */
  specials(runs, prefer) {
    const made = [], taken = new Set(), key = p => p[0] + ',' + p[1];
    const choose = cells => cells.find(p => prefer.some(q => key(q) === key(p))) || cells[Math.floor(cells.length / 2)];
    const add = (p, s) => { if (!taken.has(key(p))) { taken.add(key(p)); made.push({ p, s }); } };
    runs.filter(r => r.cells.length >= 5).forEach(r => add(choose(r.cells), 'x'));
    runs.filter(r => r.dir === 'h').forEach(h => runs.filter(r => r.dir === 'v').forEach(v => {
      const cross = h.cells.find(p => v.cells.some(q => key(p) === key(q)));
      if (cross) add(cross, 'b');
    }));
    runs.filter(r => r.cells.length === 4).forEach(r => add(choose(r.cells), r.dir === 'h' ? 'v' : 'h'));
    return made;
  },
  /* Grow a set of cleared cells through any special tiles it touches. */
  expand(g, cells) {
    const n = g.length, seen = new Set(), queue = cells.slice(), out = [];
    let blasts = 0;
    while (queue.length) {
      const [r, c] = queue.shift();
      if (r < 0 || c < 0 || r >= n || c >= n || seen.has(r * n + c) || !g[r][c]) continue;
      seen.add(r * n + c); out.push([r, c]);
      const s = g[r][c].s;
      if (!s) continue;
      blasts++;
      if (s === 'h') for (let k = 0; k < n; k++) queue.push([r, k]);
      if (s === 'v') for (let k = 0; k < n; k++) queue.push([k, c]);
      if (s === 'b') for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) queue.push([r + i, c + j]);
      if (s === 'x') {
        const count = {};
        g.flat().forEach(t => { if (t && t.c >= 0) count[t.c] = (count[t.c] || 0) + 1; });
        const top = +Object.keys(count).sort((a, b) => count[b] - count[a])[0];
        g.forEach((row, i) => row.forEach((t, j) => { if (t && t.c === top) queue.push([i, j]); }));
      }
    }
    return { cells: out, blasts };
  },
  cratesBeside(g, cells) {
    const n = g.length, out = [], seen = new Set(cells.map(p => p[0] * n + p[1]));
    cells.forEach(([r, c]) => [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([y, x]) => {
      if (y >= 0 && x >= 0 && y < n && x < n && !seen.has(y * n + x) && g[y][x] && g[y][x].c === -2) { seen.add(y * n + x); out.push([y, x]); }
    }));
    return out;
  },
  collapse(g, colors, rand) {
    const n = g.length, fresh = [];
    for (let c = 0; c < n; c++) {
      let write = n - 1;
      for (let r = n - 1; r >= 0; r--) if (g[r][c]) { const t = g[r][c]; g[r][c] = null; g[write--][c] = t; }
      const gap = write + 1;
      for (let r = write; r >= 0; r--) { g[r][c] = tile(rand.int(colors)); fresh.push({ t: g[r][c], from: r - gap, c }); }
    }
    return fresh;
  },
  reshuffle(g, rand) {
    const n = g.length, all = g.flat();
    for (let tries = 0; tries < 300; tries++) {
      rand.shuffle(all);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) g[r][c] = all[r * n + c];
      if (!this.runs(g).length && this.moves(g).length) return true;
    }
    const colors = new Set(all.map(t => t.c).filter(c => c >= 0)).size || 4;
    const crates = [];
    g.forEach((row, r) => row.forEach((t, c) => { if (t.c === -2) crates.push([r, c, t]); }));
    this.create(n, Math.max(4, colors), rand).forEach((row, r) => { g[r] = row; });
    crates.forEach(([r, c, t]) => { g[r][c] = t; });
    return false;
  }
};
