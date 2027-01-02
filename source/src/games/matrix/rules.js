/* ---------- Number Matrix ---------- */
export const Matrix = {
  RULES: {
    step: 'Every row and every column goes up by a steady step.',
    sum: 'The last column and last row are the sums (Σ).',
    double: 'Rows multiply by the same number. Columns go up by a steady step.',
    fib: 'In each row, every number is the sum of the two before it.',
    product: 'In each row, the last number is the others multiplied together.'
  },
  generate(cfg, rand) {
    const { type, rows, cols, scale } = cfg, v = [];
    const a = 1 + rand.int(4 * scale), dr = 1 + rand.int(1 + scale), dc = 1 + rand.int(1 + scale), q = scale > 3 && rand() < 0.5 ? 3 : 2;
    for (let r = 0; r < rows; r++) {
      v.push([]);
      const x = 1 + rand.int(3 * scale), y = 1 + rand.int(3 * scale);
      for (let c = 0; c < cols; c++) {
        if (type === 'step') v[r].push(a + r * dr * scale + c * dc);
        else if (type === 'double') v[r].push((a + r * dr) * Math.pow(q, c));
        else if (type === 'fib') v[r].push(c === 0 ? x : c === 1 ? y : v[r][c - 1] + v[r][c - 2]);
        else if (type === 'product') v[r].push(c < cols - 1 ? 2 + rand.int(cols > 3 ? 4 : 3 + scale) : v[r].reduce((s, n) => s * n, 1));
        else v[r].push(1 + rand.int(5 * scale + 4));
      }
    }
    if (type === 'sum') {
      for (let r = 0; r < rows - 1; r++) v[r][cols - 1] = v[r].slice(0, -1).reduce((s, n) => s + n, 0);
      for (let c = 0; c < cols; c++) { let s = 0; for (let r = 0; r < rows - 1; r++) s += v[r][c]; v[rows - 1][c] = s; }
    }
    /* Hide cells one at a time, keeping only removals that can still be deduced. */
    const given = v.map(row => row.map(() => true));
    const order = rand.shuffle([...Array(rows * cols).keys()]);
    let hidden = 0;
    for (const i of order) {
      if (hidden >= cfg.blanks) break;
      const r = Math.floor(i / cols), c = i % cols;
      given[r][c] = false;
      if (this.solvable(type, given)) hidden++; else given[r][c] = true;
    }
    return { values: v, given, type };
  },
  /* Repeatedly complete any line that has enough information. */
  solvable(type, given) {
    const known = given.map(r => r.slice()), rows = known.length, cols = known[0].length;
    const lines = [];
    for (let r = 0; r < rows; r++) lines.push(known[r].map((_, c) => [r, c]));
    if (type !== 'fib' && type !== 'product') for (let c = 0; c < cols; c++) lines.push(known.map((_, r) => [r, c]));
    let changed = true;
    while (changed) {
      changed = false;
      for (const line of lines) {
        const unknown = line.filter(([r, c]) => !known[r][c]);
        if (!unknown.length) continue;
        const enough = type === 'sum' || type === 'product' ? unknown.length === 1 : line.length - unknown.length >= 2;
        if (enough) { unknown.forEach(([r, c]) => { known[r][c] = true; }); changed = true; }
      }
    }
    return known.every(r => r.every(Boolean));
  }
};
