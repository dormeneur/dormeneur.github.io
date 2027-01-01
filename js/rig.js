// A small forward-kinematics human. Every pose on the site (walk cycle,
// kick-up to handstand, wave) is computed here, in metres, facing +x.

const PI = Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// 3x4 affine matrices stored as 12 numbers: x axis, y axis, z axis, origin.
const mul = (a, b) => {
  const r = new Array(12);
  for (let c = 0; c < 4; c++) for (let i = 0; i < 3; i++) {
    r[c * 3 + i] = a[i] * b[c * 3] + a[3 + i] * b[c * 3 + 1] + a[6 + i] * b[c * 3 + 2] + (c === 3 ? a[9 + i] : 0);
  }
  return r;
};
const T = (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z];
const Rx = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0]; };
const Ry = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0]; };
const Rz = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]; };
const chain = (...m) => m.reduce(mul);
export const apply = (m, x, y, z) => [
  m[0] * x + m[3] * y + m[6] * z + m[9],
  m[1] * x + m[4] * y + m[7] * z + m[10],
  m[2] * x + m[5] * y + m[8] * z + m[11],
];

export const LEN = { thigh: 0.44, shin: 0.43, upper: 0.29, fore: 0.26 };
export const STRIDE = 1.38;

// Lofted limb profiles: [distance along bone, depth radius, width radius, depth offset]
const limb = (len, rows) => rows.map(([t, rx, rz, cx = 0]) => [-t * len, rx, rz, cx]);
const THIGH = limb(LEN.thigh, [[-0.08, .05, .05], [0.02, .088, .082], [.25, .088, .08, .006], [.6, .07, .064, .004], [.9, .056, .052], [1.02, .053, .05]]);
const SHIN = limb(LEN.shin, [[-.03, .05, .048], [.08, .052, .048, -.002], [.3, .06, .054, -.014], [.6, .044, .042, -.006], [.88, .033, .032], [1.02, .034, .033]]);
const UPPER = limb(LEN.upper, [[-.14, .03, .03], [-.02, .058, .056], [.2, .056, .05], [.55, .047, .042, .004], [.95, .038, .038]]);
const FORE = limb(LEN.fore, [[-.02, .038, .038], [.2, .044, .04], [.6, .034, .034], [.98, .025, .027]]);
const HAND = [[.01, .02, .024], [-.04, .019, .04], [-.09, .016, .042], [-.14, .012, .034], [-.18, .007, .018]];
const FOOT = [[.02, .036, .034, 0], [-.01, .052, .036, .004], [-.035, .085, .04, .04], [-.06, .125, .046, .066], [-.078, .13, .044, .068]];
const HIPS = [[-.12, .05, .09], [-.08, .1, .15, -.008], [0, .118, .172, -.012], [.08, .1, .152], [.17, .09, .135, .006], [.22, .092, .138, .006]];
const CHEST = [[0, .092, .138, .006], [.1, .112, .158, .008], [.2, .122, .18, .006], [.28, .11, .186], [.325, .075, .15, -.006], [.355, .05, .07, -.008]];
const NECK = [[0, .056, .06], [.05, .05, .052, .004], [.12, .05, .05, .01]];
const HEAD = [[0, .035, .035, .03], [.035, .07, .055, .024], [.085, .092, .07, .014], [.145, .1, .078, .006], [.2, .088, .07, 0], [.235, .056, .046, 0], [.25, .012, .01, 0]];

export const BONES = ['hips', 'chest', 'neck', 'head', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'upperL', 'foreL', 'handL', 'upperR', 'foreR', 'handR'];
const PROFILES = [HIPS, CHEST, NECK, HEAD, THIGH, SHIN, FOOT, THIGH, SHIN, FOOT, UPPER, FORE, HAND, UPPER, FORE, HAND];

// Scatter n points on the skin, weighted by surface area.
// Returns position (bone space), normal and bone index, interleaved as 7 floats.
export function sampleBody(n, rand) {
  const strips = [];
  let total = 0;
  PROFILES.forEach((p, bone) => {
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      const area = (Math.hypot(b[0] - a[0], (b[1] - a[1] + b[2] - a[2]) / 2) + .004) * (a[1] + a[2] + b[1] + b[2]);
      total += area;
      strips.push({ bone, a, b, end: total });
    }
  });
  const out = new Float32Array(n * 7);
  for (let i = 0; i < n; i++) {
    const r = rand() * total;
    const s = strips.find(k => k.end >= r) || strips[strips.length - 1];
    const t = rand(), q = rand() * PI * 2;
    const rx = lerp(s.a[1], s.b[1], t), rz = lerp(s.a[2], s.b[2], t);
    const c = Math.cos(q), d = Math.sin(q);
    const slope = -((s.b[1] - s.a[1]) / ((s.b[0] - s.a[0]) || 1e-3));
    let nx = c / rx, nz = d / rz;
    const l = Math.hypot(nx, nz); nx /= l; nz /= l;
    const m = Math.hypot(1, slope);
    out.set([lerp(s.a[3] || 0, s.b[3] || 0, t) + rx * c, lerp(s.a[0], s.b[0], t), rz * d, nx / m, slope / m, nz / m, s.bone], i * 7);
  }
  return out;
}

// Gait curves, c = fraction of the cycle, 0 = heel strike.
const bump = (c, at, w) => { let d = Math.abs(c - at); d = Math.min(d, 1 - d); return Math.exp(-(d * d) / (2 * w * w)); };
const frac = x => x - Math.floor(x);
const hipAt = c => .1 + .41 * Math.cos(2 * PI * (c - .94));
export const kneeAt = c => .07 + .22 * bump(c, .14, .07) + 1.02 * bump(c, .72, .095);
const footAt = c => .34 * bump(c, .97, .055) - 1.0 * bump(c, .64, .075) - .25 * bump(c, .78, .07);

function walk(phase) {
  const a = frac(phase), b = frac(phase + .5);
  const s = Math.cos(2 * PI * (a - .94));
  return {
    pitch: -.05, lean: 0, twist: .1 * s,
    hipL: hipAt(a), kneeL: kneeAt(a), footL: footAt(a) - (hipAt(a) - kneeAt(a) - .05),
    hipR: hipAt(b), kneeR: kneeAt(b), footR: footAt(b) - (hipAt(b) - kneeAt(b) - .05),
    shL: -.42 * s + .02, elL: .42 - .2 * s, haL: .1,
    shR: .42 * s + .02, elR: .42 + .2 * s, haR: .1,
    abL: .1, abR: .1, exR: 0, head: .02,
  };
}

// Kick-up keyframes. Left leg steps, right leg leads the kick.
const key = (pitch, lean, hipL, kneeL, footL, hipR, kneeR, footR, sh, el, ha, ab, head) => ({
  pitch, lean, twist: 0, hipL, kneeL, footL, hipR, kneeR, footR,
  shL: sh, elL: el, haL: ha, shR: sh, elR: el, haR: ha, abL: ab, abR: ab, exR: 0, head,
});
const KICK = [
  [.24, key(-.3, -.05, .95, .75, .1, -.3, .1, .05, 2.85, .12, .1, .06, .1)],
  [.46, key(-1.3, -.25, 1.5, .7, .45, -.15, .1, -.6, 2.85, .08, .5, .05, .35)],
  [.6, key(-2.05, -.15, 1.55, .25, -.3, -.05, .12, -1.0, 2.95, .03, .75, .04, .5)],
  [.8, key(-2.75, -.05, 1.0, .7, -1.0, -.5, .1, -1.2, 3.08, .02, 1.3, .03, .5)],
  [1, key(-PI, 0, .0, .02, -1.25, .0, .02, -1.25, PI, .0, 1.5, .03, .45)],
];
const stand = t => ({
  pitch: 0, lean: 0, twist: 0, hipL: .03, kneeL: .04, footL: .01, hipR: .0, kneeR: .03, footR: .03,
  shL: .04, elL: .18, haL: .1, abL: .13, shR: .15, elR: .1, haR: 0, abR: 2.0,
  exR: .75 + .42 * Math.sin(t * 5.2), head: 0,
});
const mixPose = (a, b, t) => { const r = {}; for (const k in a) r[k] = lerp(a[k], b[k], t); return r; };

// phase: gait cycles, kick: 0..1 handstand progress, wave: 0..1, t: seconds
export function solve(phase, kick, wave, t, out) {
  let p = walk(phase);
  kick = clamp(kick);
  if (kick > 0) {
    let prev = [0, p];
    for (const k of KICK) {
      if (kick <= k[0]) { p = mixPose(prev[1], k[1], smooth(prev[0], k[0], kick) * .5 + .5 * clamp((kick - prev[0]) / (k[0] - prev[0]))); break; }
      prev = k;
    }
    const still = smooth(.9, 1, kick);           // tiny balance corrections
    p.pitch += still * .018 * Math.sin(t * 1.7);
    p.hipL += still * .03 * Math.sin(t * 1.3 + 1); p.hipR += still * .03 * Math.sin(t * 1.1);
  }
  if (wave > 0) p = mixPose(p, stand(t), wave);

  const hips = mul(Rz(p.pitch), Ry(p.twist));
  const chest = chain(Rz(p.pitch), Ry(-p.twist * .8), T(0, .2, 0), Rz(p.lean));
  const neck = chain(chest, T(-.006, .335, 0), Rz(p.head * .5 - .08));
  const head = chain(neck, T(.006, .09, 0), Rz(p.head * .5 + .08));
  const leg = (z, h, k, f) => {
    const th = chain(hips, T(0, -.04, z), Rx(z > 0 ? -.03 : .03), Rz(h));
    const sh = chain(th, T(0, -LEN.thigh, 0), Rz(-k));
    return [th, sh, chain(sh, T(0, -LEN.shin, 0), Rz(f))];
  };
  const arm = (z, s, e, h, ab, ex) => {
    const d = z > 0 ? -1 : 1;
    const up = chain(chest, T(0, .27, z), Rx(d * ab), Rz(s));
    const fo = chain(up, T(0, -LEN.upper, 0), Rx(d * ex), Rz(e));
    return [up, fo, chain(fo, T(0, -LEN.fore, 0), Rz(h))];
  };
  const b = [hips, chest, neck, head,
    ...leg(.092, p.hipL, p.kneeL, p.footL), ...leg(-.092, p.hipR, p.kneeR, p.footR),
    ...arm(.2, p.shL, p.elL, p.haL, p.abL, 0), ...arm(-.2, p.shR, p.elR, p.haR, p.abR, p.exR)];

  // Plant whatever is lowest on the floor, and hold the supporting limb still in x.
  let low = 1e9;
  for (const i of [6, 9]) for (const x of [-.06, .19]) low = Math.min(low, apply(b[i], x, -.08, 0)[1]);
  for (const i of [12, 15]) low = Math.min(low, apply(b[i], 0, 0, 0)[1] - .025, apply(b[i], 0, -.18, 0)[1] - .01);
  let dx = 0;
  if (kick > 0) {
    const foot = b[6][9], hand = (b[12][9] + b[15][9]) / 2, s = smooth(.4, .66, kick);
    dx = lerp(lerp(0, .3 - foot, smooth(0, .24, kick)), 1.0 - hand, s) - .7 * smooth(0, 1, kick);
  }
  for (let i = 0; i < 16; i++) { b[i][9] += dx; b[i][10] -= low + .9; }
  if (out) for (let i = 0; i < 16; i++) {
    const m = b[i], o = out.offset + i * 16;
    for (let c = 0; c < 4; c++) { out.data[o + c * 4] = m[c * 3]; out.data[o + c * 4 + 1] = m[c * 3 + 1]; out.data[o + c * 4 + 2] = m[c * 3 + 2]; }
  }
  return b;
}

export function joints(b) {
  const o = i => [b[i][9], b[i][10], b[i][11]];
  const end = (i, x, y) => apply(b[i], x, y, 0);
  const headTop = end(3, .01, .13), chest = end(1, 0, .27);
  return [
    [headTop, chest], [chest, o(0)],
    [o(0), o(4)], [o(4), o(5)], [o(5), o(6)], [o(6), end(6, .17, -.06)],
    [o(0), o(7)], [o(7), o(8)], [o(8), o(9)], [o(9), end(9, .17, -.06)],
    [chest, o(10)], [o(10), o(11)], [o(11), o(12)],
    [chest, o(13)], [o(13), o(14)], [o(14), o(15)],
  ];
}
