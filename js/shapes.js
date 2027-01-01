// Point-cloud targets the figure dissolves into. Each returns n * 4 floats:
// x, y, z and a phase used for the light that travels through the shape
// (negative phase = no travelling light, just a steady glow of |phase|).

const TAU = Math.PI * 2;
const fill = (n, fn) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(fn(i), i * 4); return a; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const jit = (p, r, s) => [p[0] + (r() - .5) * s, p[1] + (r() - .5) * s, p[2] + (r() - .5) * s];
const onEdge = (edges, r, s = .012) => {
  const k = Math.floor(r() * edges.length), t = r();
  return [...jit(mix(edges[k][0], edges[k][1], t), r, s), (k * .137) % 1 + t * .35];
};
const ball = (c, rad, r) => {
  const u = r() * 2 - 1, q = r() * TAU, s = Math.sqrt(1 - u * u);
  return [c[0] + rad * s * Math.cos(q), c[1] + rad * u, c[2] + rad * s * Math.sin(q)];
};
const boxEdges = (c, w, h, d) => {
  const v = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([c[0] + x * w / 2, c[1] + y * h / 2, c[2] + z * d / 2]);
  return [[0, 1], [0, 2], [0, 4], [3, 1], [3, 2], [3, 7], [5, 1], [5, 4], [5, 7], [6, 2], [6, 4], [6, 7]].map(([a, b]) => [v[a], v[b]]);
};

// Sparkling Gems: a round brilliant, cut to roughly real proportions.
export function gem(n, r) {
  const ring = (count, rad, y, off) => Array.from({ length: count }, (_, i) => { const q = (i + off) / count * TAU; return [rad * Math.cos(q), y, rad * Math.sin(q)]; });
  const table = ring(8, .58, .42, 0), star = ring(8, .8, .26, .5), gird = ring(16, 1.05, .06, 0), low = ring(16, 1.05, 0, 0), pav = ring(8, .5, -.52, .5), cul = [0, -.98, 0];
  const E = [], F = [];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8, g = i * 2, g1 = g + 1, g2 = (g + 2) % 16;
    E.push([table[i], table[j]], [table[i], star[i]], [star[i], table[j]], [star[i], gird[g1]], [table[i], gird[g]], [star[i], gird[g]], [star[i], gird[g2]]);
    E.push([pav[i], low[g]], [pav[i], low[g2]], [pav[i], low[g1]], [pav[i], cul], [low[g], cul]);
    F.push([[0, .42, 0], table[i], table[j]], [table[i], star[i], table[j]], [table[i], star[i], gird[g]], [star[i], gird[g], gird[g1]], [star[i], gird[g1], gird[g2]], [pav[i], low[g], low[g2]], [pav[i], low[g], cul], [pav[i], low[g2], cul]);
  }
  for (let i = 0; i < 16; i++) { const j = (i + 1) % 16; E.push([gird[i], gird[j]], [low[i], low[j]]); }
  return fill(n, i => {
    if (i % 10 < 7) return onEdge(E, r, .01);
    const k = Math.floor(r() * F.length), f = F[k];
    let a = r(), b = r(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    const p = [0, 1, 2].map(q => f[0][q] + (f[1][q] - f[0][q]) * a + (f[2][q] - f[0][q]) * b);
    return [...p, -(.06 + .3 * ((k * 7) % 5 === 0))];
  });
}

// Rooms.io: a hotel, with some rooms occupied.
export function hotel(n, r) {
  const fl = 9, cols = 5, w = 1.3, h = 2.0, d = .7, E = boxEdges([0, 0, 0], w, h, d), lit = [];
  for (let f = 1; f < fl; f++) { const y = -h / 2 + f * h / fl; for (const z of [-d / 2, d / 2]) E.push([[-w / 2, y, z], [w / 2, y, z]]); for (const x of [-w / 2, w / 2]) E.push([[x, y, -d / 2], [x, y, d / 2]]); }
  for (let c = 1; c < cols; c++) for (const z of [-d / 2, d / 2]) { const x = -w / 2 + c * w / cols; E.push([[x, -h / 2, z], [x, h / 2, z]]); }
  for (let f = 0; f < fl; f++) for (let c = 0; c < cols; c++) for (const z of [-1, 1]) if ((f * 7 + c * 5 + (z > 0 ? 3 : 0)) % 4 === 0) lit.push([-w / 2 + (c + .5) * w / cols, -h / 2 + (f + .5) * h / fl, z * d / 2]);
  return fill(n, i => {
    if (i % 10 < 6) return onEdge(E, r, .008);
    const k = Math.floor(r() * lit.length), c = lit[k];
    return [c[0] + (r() - .5) * .2, c[1] + (r() - .5) * .16, c[2], -(.35 + (k % 3) * .2)];
  });
}

// Cestrum: many restaurants, one aggregation layer, many orders.
export function aggregator(n, r) {
  const ring = (c, rad, x) => Array.from({ length: c }, (_, i) => { const q = i / c * TAU + .2; return [x, rad * Math.cos(q), rad * Math.sin(q)]; });
  const L = ring(14, .95, -.95), R = ring(22, .95, .95), M = ring(3, .2, -.05), E = [];
  L.forEach((p, i) => E.push([p, M[i % 3]])); R.forEach((p, i) => E.push([M[i % 3], p])); M.forEach((p, i) => E.push([p, M[(i + 1) % 3]]));
  const curve = (a, b, t) => { const s = t * t * (3 - 2 * t); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]; };
  const nodes = [...L, ...R];
  return fill(n, i => {
    if (i % 10 < 6) { const e = E[Math.floor(r() * E.length)], t = r(); return [...jit(curve(e[0], e[1], t), r, .014), ((e[0][0] + (e[1][0] - e[0][0]) * t) * .5 + 1 + e[0][1] * .2) % 1]; }
    if (i % 10 < 8) return [...ball(nodes[Math.floor(r() * nodes.length)], .045, r), -.55];
    return [...ball(M[Math.floor(r() * 3)], .11, r), -.6];
  });
}

// RingZero: a star schema. One fact table, six dimensions.
export function star(n, r) {
  const E = [], rows = [];
  const table = (c, w, h, k) => {
    E.push(...boxEdges(c, w, h, .06));
    for (let i = 1; i < k; i++) rows.push([[c[0] - w / 2, c[1] - h / 2 + i * h / k, c[2] + .03], [c[0] + w / 2, c[1] - h / 2 + i * h / k, c[2] + .03]]);
  };
  table([0, 0, 0], .56, .72, 9);
  const links = [];
  for (let i = 0; i < 6; i++) {
    const q = i / 6 * TAU + Math.PI / 6, c = [1.02 * Math.cos(q), .82 * Math.sin(q), .35 * Math.sin(q * 2)];
    table(c, .4, .34, 5); links.push([c, [0, 0, 0]], [c, [0, 0, 0]], [c, [0, 0, 0]]);
  }
  return fill(n, i => {
    const m = i % 10;
    if (m < 4) return [...onEdge(E, r, .008).slice(0, 3), -.45];
    if (m < 7) return [...onEdge(rows, r, .006).slice(0, 3), -.22];
    return onEdge(links, r, .014);
  });
}

// GDG: a chain of blocks.
export function blocks(n, r) {
  const E = [], links = [], c = Array.from({ length: 6 }, (_, i) => [(i - 2.5) * .5, Math.sin(i * 1.05) * .36, Math.cos(i * 1.05) * .36]);
  c.forEach((p, i) => { E.push(...boxEdges(p, .32, .32, .32), ...boxEdges(p, .14, .14, .14)); if (i) links.push([c[i - 1], p]); });
  return fill(n, i => {
    if (i % 10 < 8) { const e = onEdge(E, r, .008); e[3] = (e[0] * .4 + 1) % 1; return e; }
    const e = onEdge(links, r, .03); return [e[0], e[1], e[2], -.6];
  });
}

// QKD x GNN: a 50-node network with keys being routed across it.
export function network(n, r) {
  const P = [];
  while (P.length < 50) {
    let best, bd = -1;
    for (let k = 0; k < 12; k++) {
      const p = ball([0, 0, 0], .35 + .75 * Math.cbrt(r()), r);
      const d = Math.min(9, ...P.map(q => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));
      if (d > bd) { bd = d; best = p; }
    }
    P.push(best);
  }
  const E = [], seen = new Set();
  P.forEach((p, i) => P.map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), j]).sort((a, b) => a[0] - b[0]).slice(1, 4).forEach(([, j]) => {
    const k = i < j ? i + '-' + j : j + '-' + i; if (!seen.has(k)) { seen.add(k); E.push([p, P[j]]); }
  }));
  return fill(n, i => i % 10 < 7 ? onEdge(E, r, .008) : [...ball(P[i % 50 === 0 ? 0 : Math.floor(r() * 50)], .038, r), -.6]);
}

// Resting state behind reading-heavy sections: a low swell.
export function field(n, r) {
  return fill(n, () => { const x = (r() - .5) * 7, z = (r() - .5) * 5; return [x, -.95, z, -.16]; });
}
