// Golden Dust that circles the dial during rest. It only animates while it can be seen.
import { state } from './state.js';
import { dial, dustBack, dustFront, dustFace } from './dom.js';

// All sizes below are for a dial of this width, and scale with the real one
const DIAL_WIDTH = 359;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// One glowing mote, drawn once per house and stamped for every particle
const mote = document.createElement('canvas');
mote.width = mote.height = 64;

// Redraws the mote in the colors of the current house
export function colorDust() {
  const styles = getComputedStyle(document.documentElement);
  const color = (name) => styles.getPropertyValue(`--dust-${name}`).trim();

  const ctx = mote.getContext('2d');
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, color('core'));
  glow.addColorStop(0.13, color('light'));
  glow.addColorStop(0.3, `${color('mid')}99`);
  glow.addColorStop(0.6, `${color('deep')}2e`);
  glow.addColorStop(1, `${color('deep')}00`);
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);

  updateDust();
}

// `spread` under 1 pushes particles outwards, over 1 pulls them towards the inner radius
function createParticles(count, spread) {
  return Array.from({ length: count }, () => ({
    angle: Math.random() * 2 * Math.PI,
    distance: Math.random() ** spread,
    size: Math.random() < 0.2 ? 24 + Math.random() * 26 : 8 + Math.random() * 12,
    speed: 0.5 + Math.random(),
    phase: Math.random() * 2 * Math.PI,
  }));
}

const behind = createParticles(900, 1.5);
const inFront = createParticles(110, 0.8);
const inFace = createParticles(75, 0.45);

let time = Math.random() * 50;
let strength = 0; // 0 is no dust, 1 is all of it
let flow = 1; // slows down when the timer is paused
let lastFrame = 0;
let running = false;

function paint(canvas, particles, { x, y, inner, outer, scale }, t, alpha) {
  const ratio = Math.min(devicePixelRatio, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }

  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (alpha < 0.01) return;

  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    const orbit = inner + (outer - inner) * p.distance;
    const angle = p.angle + t * p.speed * 16 / (orbit / scale + 60);
    const radius = orbit + 9 * scale * Math.sin(t * 0.5 * p.speed + p.phase);
    const px = x + Math.cos(angle) * radius + 7 * Math.sin(t * 0.7 + p.phase * 3);
    const py = y + Math.sin(angle) * radius + 7 * Math.cos(t * 0.6 + p.phase * 2);
    const size = p.size * scale;
    if (px < -size || py < -size || px > width + size || py > height + size) continue;
    ctx.globalAlpha = alpha * (0.35 + 0.65 * Math.sin(t * p.speed * 0.8 + p.phase) ** 2);
    ctx.drawImage(mote, px - size / 2, py - size / 2, size, size);
  }
}

function paintAll() {
  const rect = dial.getBoundingClientRect();
  // Back on the setup screen: don't leave the last frame of dust on its velvet
  if (rect.width === 0) {
    dustBack.getContext('2d').clearRect(0, 0, dustBack.width, dustBack.height);
    strength = 0;
    return;
  }

  const scale = rect.width / DIAL_WIDTH;
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const outer = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // Same density on every screen size
  const share = Math.min(1, innerWidth * innerHeight / 600000);

  paint(dustBack, behind.slice(0, Math.round(behind.length * share)),
    { x, y, inner: 172 * scale, outer, scale }, time, strength);
  paint(dustFront, inFront.slice(0, Math.round(inFront.length * share)),
    { x, y, inner: 60 * scale, outer, scale }, time * 1.3, strength * 0.9);
  // The face is round, or a wide window in compact mode, which cuts off what doesn't fit
  const { clientWidth, clientHeight } = dustFace;
  paint(dustFace, inFace,
    { x: clientWidth / 2, y: clientHeight / 2, inner: 20 * scale, outer: clientWidth * 0.47, scale }, time, strength * 0.75);
}

function frame(now) {
  const seconds = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  const target = document.body.classList.contains('rest-mode') ? 1 : 0;
  if (reducedMotion.matches) {
    strength = target;
  } else {
    strength += (target - strength) * seconds * 1.5;
    flow += ((state.isRunning ? 1 : 0.12) - flow) * seconds * 2;
    time += seconds * flow;
  }
  if (target === 0 && strength < 0.02) strength = 0;
  paintAll();

  // With reduced motion the dust is a still picture
  if (strength === 0 || reducedMotion.matches) {
    running = false;
    return;
  }
  requestAnimationFrame(frame);
}

// Call when rest starts or ends. The dust fades in and out by itself, and stops animating once it is gone.
export function updateDust() {
  if (running) return;
  running = true;
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', updateDust);
