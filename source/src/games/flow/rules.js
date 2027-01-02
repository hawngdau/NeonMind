/* ---------- Light Logic and Hexa Flow (any cell graph) ---------- */
export const Flow = {
  square(n) {
    const nb = [], snake = [], pos = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const near = [];
      if (r > 0) near.push((r - 1) * n + c); if (r < n - 1) near.push((r + 1) * n + c);
      if (c > 0) near.push(r * n + c - 1); if (c < n - 1) near.push(r * n + c + 1);
      nb.push(near); snake.push(r * n + (r % 2 ? n - 1 - c : c)); pos.push([c + 0.5, r + 0.5]);
    }
    return { kind: 'square', n, count: n * n, nb, snake, pos, width: n, height: n };
  },
  /* Hexagon of hexagons with radius R, pointy-topped, in axial coordinates. */
  hex(R) {
    const axial = [], index = {}, rows = [];
    for (let r = -R; r <= R; r++) {
      const row = [];
      for (let q = Math.max(-R, -r - R); q <= Math.min(R, -r + R); q++) { index[q + ',' + r] = axial.length; row.push(axial.length); axial.push([q, r]); }
      rows.push(row);
    }
    const nb = axial.map(([q, r]) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([dq, dr]) => index[(q + dq) + ',' + (r + dr)]).filter(i => i !== undefined));
    const snake = rows.flatMap((row, i) => i % 2 ? row.slice().reverse() : row);
    const w = Math.sqrt(3), width = (2 * R + 1) * w, height = 3 * R + 2;
    const pos = axial.map(([q, r]) => [width / 2 + w * (q + r / 2), height / 2 + 1.5 * r]);
    return { kind: 'hex', n: R, count: axial.length, nb, snake, pos, width, height };
  },
  /* A path through every cell, randomised with "backbite" moves, then cut into pieces.
     The pieces are a valid solution, so every board is solvable. Some short pieces become walls. */
  build(geo, opt, rand) {
    const pairs = opt.pairs, walls = opt.walls || 0;
    let out;
    for (let attempt = 0; attempt < 80; attempt++) {
      let path = geo.snake.slice();
      for (let step = 0; step < geo.count * 30; step++) {
        if (rand() < 0.5) path.reverse();
        const near = geo.nb[path[0]].filter(x => x !== path[1]);
        if (!near.length) continue;
        const i = path.indexOf(rand.pick(near));
        path = path.slice(0, i).reverse().concat(path.slice(i));
      }
      const lengths = new Array(pairs).fill(3);
      for (let left = geo.count - walls - 3 * pairs; left > 0; left--) lengths[rand.int(pairs)]++;
      const parts = lengths.map(len => ({ len, wall: false }));
      for (let i = 0; i < walls; i++) parts.splice(rand.int(parts.length + 1), 0, { len: 1, wall: true });
      let at = 0;
      const paths = [], blocked = [];
      parts.forEach(part => { const seg = path.slice(at, at += part.len); if (part.wall) blocked.push(seg[0]); else paths.push(seg); });
      out = { paths, walls: blocked, waypoints: [] };
      if (!paths.some(p => geo.nb[p[0]].includes(p[p.length - 1]))) break;
    }
    /* a waypoint is a cell of one solution path that the player's line must visit */
    rand.shuffle(out.paths.map((_, i) => i)).slice(0, opt.waypoints || 0).forEach(i => {
      const p = out.paths[i];
      out.waypoints[i] = p[1 + rand.int(p.length - 2)];
    });
    return out;
  },
  generate(n, pairs, rand) { return this.build(this.square(n), { pairs }, rand).paths; }
};
