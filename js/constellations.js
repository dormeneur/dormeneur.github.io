// Two small star charts: a person walking, and a 50-node network.

const TAU = Math.PI * 2;
const bump = (c, at, w) => { let d = Math.abs(c - at); d = Math.min(d, 1 - d); return Math.exp(-d * d / (2 * w * w)); };
const reach = (o, a, l) => [o[0] + Math.sin(a) * l, o[1] + Math.cos(a) * l];

// Joints of a walking figure at time t (in gait cycles), as pairs of stars to connect.
function walker(t) {
  const bob = .012 * Math.cos(t * TAU * 2);
  const hip = [0, .02 + bob], neck = [.035, -.5 + bob], head = [.06, -.7 + bob], lines = [[head, neck], [neck, hip]];
  for (const o of [0, .5]) {
    const c = (t + o) % 1, swing = Math.cos(TAU * (c - .94));
    const h = .1 + .42 * swing, k = .07 + .22 * bump(c, .14, .07) + bump(c, .72, .095);
    const knee = reach(hip, h, .42), ankle = reach(knee, h - k, .41), toe = reach(ankle, h - k + 1.35 - .5 * bump(c, .64, .08), .14);
    const elbow = reach(neck, -.42 * swing, .27), hand = reach(elbow, -.42 * swing + .5, .25);
    lines.push([hip, knee], [knee, ankle], [ankle, toe], [neck, elbow], [elbow, hand]);
  }
  return lines;
}

const net = (() => {
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pts = [];
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  while (pts.length < 50) {
    let best, bd = -1;
    for (let k = 0; k < 14; k++) {
      const a = r() * TAU, d = Math.sqrt(r()), p = [Math.cos(a) * d * 1.25, Math.sin(a) * d * .85], m = Math.min(9, ...pts.map(q => far(p, q)));
      if (m > bd) { bd = m; best = p; }
    }
    pts.push(best);
  }
  const edges = new Set();
  pts.forEach((p, i) => pts.map((q, j) => [far(p, q), j]).sort((a, b) => a[0] - b[0]).slice(1, 4).forEach(([, j]) => edges.add(i < j ? `${i},${j}` : `${j},${i}`)));
  const list = [...edges].map(e => e.split(',').map(Number));
  const near = pts.map((_, i) => list.filter(e => e.includes(i)).map(e => (e[0] === i ? e[1] : e[0])));
  return { pts, list, near, path: [0, near[0][0]], at: 0 };
})();

function hop() {
  const c = net.path[net.path.length - 1], fresh = net.near[c].filter(j => !net.path.slice(-4).includes(j)), from = fresh.length ? fresh : net.near[c];
  net.path.push(from[Math.floor(Math.random() * from.length)]);
  if (net.path.length > 7) net.path.shift();
}

export function drawChart(cv, t, dt) {
  const b = cv.getBoundingClientRect();
  if (b.bottom < 0 || b.top > innerHeight || !b.width) return;
  const k = Math.min(2, devicePixelRatio || 1), w = Math.round(b.width * k), h = Math.round(b.height * k);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d');
  g.clearRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2);
  const star = (x, y, r, col = '#eaf1ff') => {
    const q = g.createRadialGradient(x, y, 0, x, y, r * 5);
    q.addColorStop(0, 'rgba(140,175,255,.55)'); q.addColorStop(1, 'rgba(140,175,255,0)');
    g.fillStyle = q; g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  };
  const line = (a, c, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(...a); g.lineTo(...c); g.stroke(); };

  if (cv.dataset.chart === 'walk') {
    const S = h * .54, at = p => [p[0] * S, (p[1] - .06) * S], lines = walker(t * .42), seen = new Set();
    for (const [a, c] of lines) line(at(a), at(c), 'rgba(143,174,255,.6)', 1.3 * k);
    lines.flat().forEach((p, i) => { if (!seen.has(p)) { seen.add(p); star(...at(p), (i === 0 ? 5 : 2.6) * k); } });
  } else {
    const S = Math.min(w / 2.7, h / 1.9), at = i => net.pts[i].map(v => v * S);
    for (const [a, c] of net.list) line(at(a), at(c), 'rgba(110,145,245,.34)', k);
    net.at += dt * 2.2;
    while (net.at > 1) { net.at--; hop(); }
    for (let i = 1; i < net.path.length; i++) {
      const a = at(net.path[i - 1]), c = at(net.path[i]), last = i === net.path.length - 1;
      const e = last ? [a[0] + (c[0] - a[0]) * net.at, a[1] + (c[1] - a[1]) * net.at] : c;
      line(a, e, `rgba(255,190,105,${(i / net.path.length).toFixed(2)})`, 2 * k);
      if (last) star(...e, 3.4 * k, '#ffd596');
    }
    net.pts.forEach((_, i) => star(...at(i), (1.5 + (i % 4) * .45) * k));
  }
  g.restore();
}
