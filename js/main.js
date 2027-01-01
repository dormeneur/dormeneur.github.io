import { createStage } from './stage.js';
import { kneeAt } from './rig.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 860px)');
const small = narrow.matches || matchMedia('(pointer: coarse)').matches;

/* ---------- where the figure stands in each scene ---------- */
// off: screen position (-1..1), scale, glow, yaw. Second entry is for narrow screens.
const SCENES = {
  walk: ['body', { off: [.4, -.03], scale: .97, glow: 1, yaw: -.35, ghost: 1 }, { off: [.3, .04], scale: .62, glow: 1, yaw: -.45, ghost: 1 }],
  kick: ['body', { off: [.44, -.1], scale: .84, glow: 1, yaw: -.3, ghost: 1 }, { off: [.1, .36], scale: .42, glow: 1, yaw: -.3, ghost: 1 }],
  gem: ['gem', { off: [.47, 0], scale: .8, glow: 1, yaw: 0 }, null],
  hotel: ['hotel', { off: [.47, 0], scale: .84, glow: 1, yaw: 0 }, null],
  aggregator: ['aggregator', { off: [.47, 0], scale: .78, glow: 1, yaw: 0 }, null],
  star: ['star', { off: [.47, 0], scale: .74, glow: 1, yaw: 0 }, null],
  blocks: ['blocks', { off: [.47, 0], scale: .74, glow: 1, yaw: 0 }, null],
  field: ['field', { off: [0, 0], scale: 1, glow: .8, yaw: 0 }, { off: [0, 0], scale: 1, glow: .6, yaw: 0 }],
  gait: ['body', { off: [.52, .06], scale: .8, glow: .6, yaw: -.12, ghost: .5 }, { off: [.3, .42], scale: .4, glow: .8, yaw: -.12, ghost: .5 }, { skeleton: 1 }],
  network: ['network', { off: [.47, 0], scale: .8, glow: 1, yaw: 0 }, { off: [0, .44], scale: .42, glow: .9, yaw: 0 }],
  wave: ['body', { off: [.52, -.02], scale: .92, glow: 1, yaw: 1.35, ghost: .25 }, { off: [.5, .42], scale: .42, glow: .9, yaw: 1.35, ghost: .25 }, { wave: 1 }],
};
const ROLE_NARROW = { off: [0, .5], scale: .36, glow: .9, yaw: 0 };

let stage = null;
try { stage = createStage($('#stage'), { small, still }); } catch (e) { console.warn('3D stage unavailable:', e.message); }
if (!stage) document.documentElement.classList.add('no-stage');

const marks = $$('[data-scene]');
let current = '';
function pickScene() {
  const line = innerHeight * .62;
  let hit = marks[0];
  for (const m of marks) if (m.getBoundingClientRect().top < line) hit = m;
  const name = hit.dataset.scene;
  if (name === current) return;
  current = name;
  document.documentElement.dataset.now = name;
  const [shape, wide, slim, opts] = SCENES[name];
  stage?.scene(shape, narrow.matches ? slim || ROLE_NARROW : wide, opts);
}

/* ---------- the name: each letter has its own width axis ---------- */
const letters = $$('.name .line').map(line => {
  const t = line.textContent; line.textContent = '';
  return [...t].map(c => { const s = document.createElement('span'); s.textContent = c; line.append(s); return { s, w: 100, x: 0 }; });
});
let px = -1, py = -1;
// Nudge each row's average width until it spans the page, whatever the letters are doing.
const means = letters.map(() => 110);
function measureName() {
  letters.forEach((row, r) => {
    const box = row.map(l => l.s.getBoundingClientRect());
    row.forEach((l, i) => { l.x = box[i].left + box[i].width / 2; });
    const have = box[box.length - 1].right - box[0].left, room = innerWidth - box[0].left * 2;
    means[r] = clamp(means[r] * (1 + (room / have - 1) * .5), 50, 150);
  });
}
function stretch(t) {
  letters.forEach((row, r) => {
    const raw = row.map((l, i) => {
      if (px >= 0) { const d = (l.x - px) / innerWidth; return Math.exp(-d * d * 38); }
      return .5 + .5 * Math.sin(t * .9 - i * .85 + r * 1.9);
    });
    const mean = raw.reduce((a, b) => a + b) / raw.length;
    row.forEach((l, i) => {
      const to = clamp(means[r] + (raw[i] - mean) * 80, 50, 150);
      l.w += (to - l.w) * .1;
      l.s.style.fontVariationSettings = `"wght" 900, "wdth" ${l.w.toFixed(1)}`;
    });
  });
}

/* ---------- projects: vertical scroll drives the reel sideways ---------- */
const reel = $('.reel'), track = $('.track'), plates = $$('.plate');
let travel = 0;
const pinned = () => !narrow.matches && !still && innerHeight > 560;
function layout() {
  document.documentElement.classList.toggle('pinned', pinned());
  travel = pinned() ? track.scrollWidth - innerWidth : 0;
  reel.style.height = pinned() ? `${travel + innerHeight}px` : '';
  track.style.transform = '';
  measureName(); stage?.resize(); current = ''; pickScene();
}
function moveReel() {
  if (!pinned()) return;
  const r = reel.getBoundingClientRect();
  if (r.top > innerHeight || r.bottom < 0) return;
  const x = clamp(-r.top, 0, travel);
  track.style.transform = `translate3d(${-x}px,0,0)`;
  for (const p of plates) {
    const d = clamp((p.offsetLeft + p.offsetWidth / 2 - x - innerWidth / 2) / innerWidth, -1, 1);
    p.style.setProperty('--d', d.toFixed(3)); p.classList.toggle('lit', Math.abs(d) < .34);
  }
}
track.addEventListener('focusin', e => {
  const p = e.target.closest('.plate'); if (!p || !pinned()) return;
  reel.querySelector('.pin').scrollLeft = 0;
  if (!e.target.matches(':focus-visible')) return;
  const top = reel.getBoundingClientRect().top + scrollY;
  scrollTo({ top: top + clamp(p.offsetLeft + p.offsetWidth / 2 - innerWidth / 2, 0, travel) });
});

/* ---------- handstand scrub ---------- */
const kick = $('.kick'), beats = $$('.beat');
function moveKick() {
  const r = kick.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight));
  if (stage && (current === 'gait' || current === 'wave')) stage.state.kick *= still || stage.state.morph < .15 ? 0 : .92;
  else if (stage) stage.state.kick = still ? (r.top < innerHeight * .6 ? 1 : 0) : clamp((p - .06) / .62) * 1.25;
  const second = p > .5;
  if (!still) { beats[0].classList.toggle('on', !second); beats[1].classList.toggle('on', second); }
}

/* ---------- live knee-flexion trace, read from the walking figure ---------- */
const trace = $('.trace canvas'), tctx = trace.getContext('2d');
function drawTrace() {
  const r = trace.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight || !r.width) return;
  const k = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * k), h = Math.round(r.height * k);
  if (trace.width !== w || trace.height !== h) { trace.width = w; trace.height = h; }
  const ph = stage ? stage.state.phase : .3;
  tctx.clearRect(0, 0, w, h);
  const y = v => h - (v / 1.2) * h * .86 - h * .05;
  for (const [o, col, lw] of [[.5, '#2f4dff', 2], [0, '#dbe7ff', 2.5]]) {
    tctx.beginPath();
    for (let x = 0; x <= w * .97; x += 2 * k) { const c = ph + o - (w * .97 - x) / w * 3; tctx.lineTo(x, y(kneeAt(c - Math.floor(c)))); }
    tctx.strokeStyle = col; tctx.lineWidth = lw * k; tctx.stroke();
    const c = ph + o; tctx.beginPath(); tctx.arc(w * .97, y(kneeAt(c - Math.floor(c))), 4 * k, 0, 7); tctx.fillStyle = col; tctx.fill();
  }
}

/* ---------- pointer, clicks, copy, resume ---------- */
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  px = e.clientX; py = e.clientY; stage?.pointer(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2);
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { px = -1; });
addEventListener('pointerdown', e => stage?.shock(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), { passive: true });

const copy = $('.copy'), said = $('.copied');
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(copy.dataset.email); said.textContent = 'Copied to clipboard'; }
  catch { said.textContent = 'Could not copy. Select the address above.'; }
  setTimeout(() => { said.textContent = ''; }, 2600);
});
$('.year').textContent = new Date().getFullYear();

/* ---------- loop ---------- */
addEventListener('resize', layout);
document.fonts.ready.then(layout);
addEventListener('load', layout);
layout();

let last = performance.now(), sy = scrollY, speed = 0, slow = 0, n = 0;
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000), real = now - last; last = now;
  const v = Math.abs(scrollY - sy) / innerHeight / Math.max(dt, .008); sy = scrollY; speed += (v - speed) * .08;
  pickScene(); moveKick(); moveReel();
  if (!still && scrollY < innerHeight) { stretch(now / 1000); if (++n % 4 === 0) measureName(); }
  stage?.frame(dt, speed * .6);
  drawTrace();
  slow = real > 30 && real < 200 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 50) { stage?.lowerQuality(); slow = 0; }
  if (!still) requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
if (still) { let q = false; const once = () => { if (q) return; q = true; requestAnimationFrame(t => { q = false; tick(t); }); }; addEventListener('scroll', once, { passive: true }); addEventListener('resize', once); }

// Build the remaining shapes while the browser is idle, so the first morph never hitches.
const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
let w = 0; const warm = () => { if (stage?.warm(w++)) idle(warm); }; setTimeout(() => idle(warm), 1200);
