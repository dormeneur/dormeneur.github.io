import { createSky } from './sky.js';
import { drawChart } from './constellations.js';

const $ = q => document.querySelector(q);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 860px), (pointer: coarse)').matches;

let sky = null;
try { sky = createSky($('#sky'), { small }); } catch (e) { console.warn('Sky unavailable:', e.message); }
if (!sky) document.documentElement.classList.add('no-sky');

const charts = [...document.querySelectorAll('[data-chart]')];
const height = () => scrollY / innerHeight;
let h = height(), breeze = 0, breezeTo = 0;

addEventListener('pointermove', e => { if (e.pointerType === 'mouse') breezeTo = e.clientX / innerWidth * 2 - 1; }, { passive: true });
addEventListener('resize', () => sky?.resize());

// Click or tap any open bit of sky to let a lantern go.
if (still || !sky) $('.hint').hidden = true;
addEventListener('click', e => {
  if (still || e.target.closest('a, button, textarea, label, .lantern, img') || String(getSelection())) return;
  sky?.send(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
});

const form = $('.note'), email = form.dataset.email, said = $('.said');
form.addEventListener('submit', e => {
  e.preventDefault();
  const r = form.getBoundingClientRect(), text = form.elements.message.value.trim();
  if (!still) sky?.send((r.left + r.width / 2) / innerWidth * 2 - 1, 1 - r.top / innerHeight * 2, true);
  setTimeout(() => { location.href = `mailto:${email}?subject=${encodeURIComponent('Hello from your website')}&body=${encodeURIComponent(text)}`; }, still ? 0 : 1300);
});
$('.copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(email); said.textContent = 'Copied.'; } catch { said.textContent = 'Could not copy, sorry.'; }
  setTimeout(() => { said.textContent = ''; }, 2600);
});
$('.year').textContent = new Date().getFullYear();

let last = performance.now(), slow = 0;
function tick(now) {
  const real = now - last, dt = Math.min(.05, real / 1000), t = still ? 40 : now / 1000 + 40; last = now;
  h = still ? height() : h + (height() - h) * (1 - Math.exp(-dt * 7));
  breeze += (breezeTo - breeze) * (1 - Math.exp(-dt * 1.6));
  sky?.draw(t, dt, h, still ? 0 : breeze);
  for (const c of charts) drawChart(c, still ? .1 : t, still ? 0 : dt);
  slow = real > 28 && real < 250 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 40) { sky?.slower(); slow = 0; } // drop resolution on slower devices
  if (!still) requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
if (still) for (const ev of ['scroll', 'resize']) addEventListener(ev, () => requestAnimationFrame(tick), { passive: true });
