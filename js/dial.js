// The brass dial: a ring with one enamel arc per session, and a needle that moves around it.
// The enamel disappears behind the needle, so what is left in color is the time that is left.
import { state } from './state.js';
import { dialRing, dialNeedle, dialLabel } from './dom.js';

const CENTER = 179.5;
const RING_RADIUS = 147.5;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
// Arcs shorter than this have no room for their symbol
const MIN_SYMBOL_DEGREES = 9;

let arcs = [];

const isRest = (block) => block.classList.contains('rest');

function point(radius, degrees) {
  const radians = degrees * Math.PI / 180;
  return `${(CENTER + radius * Math.sin(radians)).toFixed(2)} ${(CENTER - radius * Math.cos(radians)).toFixed(2)}`;
}

function circle(radius, attributes) {
  return `<circle cx="${CENTER}" cy="${CENTER}" r="${radius}" ${attributes}/>`;
}

function engravedTicks() {
  let path = '';
  for (let i = 0; i < 120; i++) {
    path += `M${point(i % 5 === 0 ? 161 : 163.5, i * 3)}L${point(166.5, i * 3)}`;
  }
  return `<path d="${path}" class="dial-ticks-light" transform="translate(0 .8)"/><path d="${path}" class="dial-ticks"/>`;
}

function engravedRosette() {
  let path = '';
  for (let wave = 0; wave < 9; wave++) {
    for (let a = 0; a < 360; a += 2) {
      const radius = 118.5 + 4.5 * Math.sin((a * 24 + wave * 40) * Math.PI / 180);
      path += (a ? 'L' : 'M') + point(radius, a);
    }
    path += 'Z';
  }
  return `<g class="dial-rosette"><path d="${path}"/>${circle(112.5, '')}</g>`;
}

const ENGRAVING = engravedTicks() + engravedRosette();

// Draws the ring for the current blocks
export function buildDial() {
  const durations = Array.from(state.blocks).map(block => Number(block.dataset.duration));
  const total = durations.reduce((sum, d) => sum + d, 0);

  let start = 0;
  arcs = durations.map((duration, i) => {
    const arc = { from: start / total * 360, to: (start + duration) / total * 360, rest: isRest(state.blocks[i]) };
    start += duration;
    return arc;
  });

  const enamel = arcs.map(arc => circle(RING_RADIUS, `class="dial-arc ${arc.rest ? 'rest' : 'work'}"`)).join('');
  const dividers = arcs.map(arc =>
    `<path class="dial-divider" d="M${point(136, arc.from)}L${point(159.5, arc.from)}"/>`).join('');
  const symbols = arcs.map(arc => {
    const [x, y] = point(RING_RADIUS, (arc.from + arc.to) / 2).split(' ').map(Number);
    const hidden = arc.to - arc.from < MIN_SYMBOL_DEGREES ? 'visibility="hidden"' : '';
    return `<use class="dial-symbol ${arc.rest ? 'rest' : 'work'}" href="#${arc.rest ? 'symbolRest' : 'symbolWork'}" x="${x - 10}" y="${y - 10}" width="20" height="20" ${hidden}/>`;
  }).join('');

  dialRing.innerHTML = `
    ${circle(RING_RADIUS, 'class="ring-edge" fill="none" stroke-width="26"')}
    ${circle(RING_RADIUS, 'class="ring-shadow" fill="none" stroke-width="24.5"')}
    ${circle(RING_RADIUS, 'class="ring-bottom" fill="none" stroke-width="22"')}
    <g transform="rotate(-90 ${CENTER} ${CENTER})">${enamel}</g>
    ${circle(RING_RADIUS + 9.5, 'fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="2.5"')}
    ${circle(RING_RADIUS - 9.5, 'fill="none" stroke="#000" stroke-opacity=".2" stroke-width="3"')}
    ${dividers}${symbols}${ENGRAVING}
  `;
}

// Moves the needle and the enamel to where the timer is now
export function updateDial() {
  if (arcs.length === 0) return;

  const total = Array.from(state.blocks).reduce((sum, block) => sum + Number(block.dataset.duration), 0);
  const left = state.timeRemaining.reduce((sum, t) => sum + t, 0);
  const now = (total - left) / total * 360;

  dialNeedle.style.transform = `rotate(${now}deg)`;

  dialRing.querySelectorAll('.dial-arc').forEach((el, i) => {
    const from = Math.max(arcs[i].from, now) / 360 * RING_LENGTH;
    const length = Math.max(0, arcs[i].to / 360 * RING_LENGTH - from);
    el.style.display = length > 0 ? '' : 'none';
    el.setAttribute('stroke-dasharray', `${length} ${RING_LENGTH}`);
    el.setAttribute('stroke-dashoffset', -from);
  });
  dialRing.querySelectorAll('.dial-symbol').forEach((el, i) => {
    el.classList.toggle('used-up', now > (arcs[i].from + arcs[i].to) / 2);
  });

  const current = state.blocks[state.currentBlockIndex];
  if (!current) dialLabel.textContent = '';
  else if (state.isRunning) dialLabel.textContent = isRest(current) ? 'Rest' : 'Work';
  else dialLabel.textContent = state.timerStarted ? 'Paused' : 'Press the button';
}
