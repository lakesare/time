// The dial: a ring with one arc per session, and a needle that moves around it.
// The arcs disappear behind the needle, so what is left in color is the time that is left.
import { state } from './state.js';
import { dialRing, dialNeedle, dialLine, dialLabel } from './dom.js';

const CENTER = 179.5;
// The middle of the ring. Its width, 22, is in style.css.
const RING_RADIUS = 168;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

let arcs = [];

const isRest = (block) => block.classList.contains('rest');

function point(radius, degrees) {
  const radians = degrees * Math.PI / 180;
  return `${(CENTER + radius * Math.sin(radians)).toFixed(2)} ${(CENTER - radius * Math.cos(radians)).toFixed(2)}`;
}

function circle(radius, attributes) {
  return `<circle cx="${CENTER}" cy="${CENTER}" r="${radius}" ${attributes}/>`;
}

// Draws the ring for the current blocks
export function buildDial() {
  const durations = Array.from(state.blocks).map(block => Number(block.dataset.duration));
  const total = durations.reduce((sum, d) => sum + d, 0);
  // Sideways, compact mode shows the blocks themselves to scale
  state.blocks.forEach((block, i) => block.style.setProperty('--seconds', durations[i]));

  let start = 0;
  arcs = durations.map((duration, i) => {
    const arc = { from: start / total * 360, to: (start + duration) / total * 360, rest: isRest(state.blocks[i]) };
    start += duration;
    return arc;
  });

  const sessions = arcs.map(arc => circle(RING_RADIUS, `class="dial-arc ${arc.rest ? 'rest' : 'work'}"`)).join('');
  const dividers = arcs.map(arc =>
    `<path class="dial-divider" d="M${point(RING_RADIUS - 11.5, arc.from)}L${point(RING_RADIUS + 11.5, arc.from)}"/>`).join('');

  dialRing.innerHTML = `
    <g transform="rotate(-90 ${CENTER} ${CENTER})">${sessions}</g>
    ${dividers}
  `;

  // The same, unrolled, for compact mode
  dialLine.innerHTML = `<div class="dial-line-sessions">${arcs.map(arc =>
    `<div class="${arc.rest ? 'rest' : 'work'}" style="flex: ${arc.to - arc.from} 0 0"></div>`).join('')}</div>`;
}

// Moves the needle and the arcs to where the timer is now
export function updateDial() {
  if (arcs.length === 0) return;

  const total = Array.from(state.blocks).reduce((sum, block) => sum + Number(block.dataset.duration), 0);
  const left = state.timeRemaining.reduce((sum, t) => sum + t, 0);
  const now = (total - left) / total * 360;

  dialNeedle.style.transform = `rotate(${now}deg)`;
  dialLine.style.setProperty('--now', `${now / 3.6}%`);

  dialRing.querySelectorAll('.dial-arc').forEach((el, i) => {
    const from = Math.max(arcs[i].from, now) / 360 * RING_LENGTH;
    const length = Math.max(0, arcs[i].to / 360 * RING_LENGTH - from);
    el.style.display = length > 0 ? '' : 'none';
    el.setAttribute('stroke-dasharray', `${length} ${RING_LENGTH}`);
    el.setAttribute('stroke-dashoffset', -from);
  });
  dialRing.querySelectorAll('.dial-divider').forEach((el, i) => {
    el.classList.toggle('used-up', now > arcs[i].from);
  });

  const current = state.blocks[state.currentBlockIndex];
  if (!current) dialLabel.textContent = '';
  else if (state.isRunning) dialLabel.textContent = isRest(current) ? 'Rest' : 'Work';
  else dialLabel.textContent = state.timerStarted ? 'Paused' : 'Press the button';
}
