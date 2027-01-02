/* ---------- Block Master ---------- */
const SHAPES = [
  ['1'], ['11'], ['1|1'], ['111'], ['1|1|1'], ['11|11'], ['11|10'], ['11|01'], ['10|11'], ['01|11'],
  ['1111'], ['1|1|1|1'], ['111|010'], ['010|111'], ['110|011'], ['011|110'],
  ['111|100|100'], ['111|001|001'], ['11111'], ['1|1|1|1|1'], ['111|111|111']
].map(s => s[0].split('|').map(row => row.split('').map(Number)));
const POOLS = [10, 16, SHAPES.length];
const cellsOf = shape => { const out = []; shape.forEach((row, r) => row.forEach((v, c) => { if (v) out.push([r, c]); })); return out; };
export const Blocks = {
  SHAPES, cellsOf,
  fits(b, shape, r, c) {
    return cellsOf(shape).every(([i, j]) => r + i >= 0 && c + j >= 0 && r + i < b.length && c + j < b.length && !b[r + i][c + j]);
  },
  spots(b, shape) {
    const out = [];
    for (let r = 0; r < b.length; r++) for (let c = 0; c < b.length; c++) if (this.fits(b, shape, r, c)) out.push([r, c]);
    return out;
  },
  fullLines(b) {
    const rows = [], cols = [];
    for (let i = 0; i < b.length; i++) {
      if (b[i].every(Boolean)) rows.push(i);
      if (b.every(row => row[i])) cols.push(i);
    }
    return { rows, cols };
  },
  /* A new tray of three. If anything can fit at all, at least one of the three will. */
  tray(b, tier, rand) {
    const make = i => ({ shape: i, color: 1 + rand.int(5) });
    const tray = [0, 1, 2].map(() => make(rand.int(POOLS[tier])));
    if (!tray.some(p => this.spots(b, SHAPES[p.shape]).length)) {
      const ok = [];
      for (let i = 0; i < POOLS[tier]; i++) if (this.spots(b, SHAPES[i]).length) ok.push(i);
      if (ok.length) tray[rand.int(3)] = make(rand.pick(ok));
    }
    return tray;
  },
  /* Score a placement for hints: favour clearing lines and touching walls or blocks. */
  best(b, tray) {
    let best = null;
    tray.forEach((p, idx) => {
      if (!p) return;
      const cells = cellsOf(SHAPES[p.shape]);
      this.spots(b, SHAPES[p.shape]).forEach(([r, c]) => {
        const copy = b.map(row => row.slice());
        cells.forEach(([i, j]) => { copy[r + i][c + j] = 1; });
        const full = this.fullLines(copy);
        let score = (full.rows.length + full.cols.length) * 100;
        cells.forEach(([i, j]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([di, dj]) => {
          const y = r + i + di, x = c + j + dj;
          if (y < 0 || x < 0 || y >= b.length || x >= b.length || b[y][x]) score++;
        }));
        if (!best || score > best.score) best = { idx, r, c, score };
      });
    });
    return best;
  }
};
