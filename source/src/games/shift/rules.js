/* ---------- Quantum Shift: sliding tiles, rotating circuits, sequences ---------- */
export const Shift = {
  neighbours(n, i) {
    const r = Math.floor(i / n), c = i % n, out = [];
    if (r > 0) out.push(i - n); if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1); if (c < n - 1) out.push(i + 1);
    return out;
  },
  /* Scramble with legal moves. "trail" holds the blank squares to revisit, which solves it. */
  slide(n, depth, rand) {
    const tiles = [...Array(n * n).keys()].map(i => (i + 1) % (n * n)), trail = [];
    let blank = n * n - 1;
    while (trail.length < depth) {
      const next = rand.pick(this.neighbours(n, blank).filter(x => x !== trail[trail.length - 1]));
      trail.push(blank); tiles[blank] = tiles[next]; tiles[next] = 0; blank = next;
    }
    if (this.solved(tiles)) return this.slide(n, depth + 1, rand);
    return { tiles, trail };
  },
  solved(tiles) { return tiles.every((v, i) => v === (i + 1) % tiles.length); },
  /* Slide the tile at i into the blank. Returns false if it is not adjacent. */
  move(state, n, i) {
    const blank = state.tiles.indexOf(0);
    if (!this.neighbours(n, blank).includes(i)) return false;
    state.tiles[blank] = state.tiles[i]; state.tiles[i] = 0;
    if (state.trail[state.trail.length - 1] === i) state.trail.pop(); else state.trail.push(blank);
    if (this.solved(state.tiles)) state.trail.length = 0;
    return true;
  },
  /* Circuit bits: 1 up, 2 right, 4 down, 8 left. A random spanning tree is the solution. */
  DIRS: [[-1, 0, 1, 4], [0, 1, 2, 8], [1, 0, 4, 1], [0, -1, 8, 2]],
  turn: mask => ((mask << 1) | (mask >> 3)) & 15,
  rotate(n, rand) {
    const sol = new Array(n * n).fill(0), start = Math.floor(n / 2) * n + Math.floor(n / 2), seen = new Set([start]), open = [start];
    while (open.length) {
      const i = rand() < 0.7 ? open[open.length - 1] : rand.pick(open);
      const r = Math.floor(i / n), c = i % n;
      const free = this.DIRS.filter(([dr, dc]) => r + dr >= 0 && c + dc >= 0 && r + dr < n && c + dc < n && !seen.has((r + dr) * n + c + dc));
      if (!free.length) { open.splice(open.indexOf(i), 1); continue; }
      const [dr, dc, bit, back] = rand.pick(free), j = (r + dr) * n + c + dc;
      sol[i] |= bit; sol[j] |= back; seen.add(j); open.push(j);
    }
    const mask = sol.map(m => { for (let k = rand.int(4); k > 0; k--) m = this.turn(m); return m; });
    if (this.circuit(n, mask, start).done) return this.rotate(n, rand);
    return { sol, mask, start };
  },
  circuit(n, mask, start) {
    const lit = new Set([start]), queue = [start];
    let loose = 0;
    mask.forEach((m, i) => this.DIRS.forEach(([dr, dc, bit, back]) => {
      if (!(m & bit)) return;
      const r = Math.floor(i / n) + dr, c = i % n + dc;
      if (r < 0 || c < 0 || r >= n || c >= n || !(mask[r * n + c] & back)) loose++;
    }));
    while (queue.length) {
      const i = queue.shift();
      this.DIRS.forEach(([dr, dc, bit, back]) => {
        const r = Math.floor(i / n) + dr, c = i % n + dc, j = r * n + c;
        if (mask[i] & bit && r >= 0 && c >= 0 && r < n && c < n && mask[j] & back && !lit.has(j)) { lit.add(j); queue.push(j); }
      });
    }
    return { lit, done: !loose && lit.size === n * n };
  },
  /* Find the next number. level 0..4 unlocks harder patterns. */
  sequence(level, rand) {
    const kinds = ['add', 'add', 'mul', 'grow', 'square', 'fib', 'alt'].slice(0, Math.min(7, 3 + level));
    const kind = rand.pick(kinds), a = 1 + rand.int(5 + level * 3), d = 2 + rand.int(3 + level * 2), t = [];
    if (kind === 'add') for (let i = 0; i < 6; i++) t.push(a + d * i);
    else if (kind === 'mul') { const q = level > 2 && rand() < 0.5 ? 3 : 2; for (let i = 0; i < 6; i++) t.push(a * Math.pow(q, i)); }
    else if (kind === 'grow') for (let i = 0, v = a; i < 6; i++) { t.push(v); v += d + i; }
    else if (kind === 'square') { const o = rand.int(3 + level); for (let i = 1; i < 7; i++) t.push((i + o) * (i + o) + a); }
    else if (kind === 'fib') { t.push(a, a + d); while (t.length < 6) t.push(t[t.length - 1] + t[t.length - 2]); }
    else for (let i = 0, v = a; i < 6; i++) { t.push(v); v = i % 2 ? v * 2 : v + d; }
    const answer = t.pop(), set = new Set([answer]);
    while (set.size < 4) { const x = answer + (rand() < 0.5 ? -1 : 1) * (1 + rand.int(Math.max(3, d * 2))); if (x > 0) set.add(x); }
    return { kind, terms: t, answer, choices: rand.shuffle([...set]) };
  }
};
