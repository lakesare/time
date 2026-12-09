// The chime. It is decoded into memory once at boot and played through Web Audio, so ringing
// it never touches the network. Chimes at the end of blocks are scheduled ahead of time on the
// audio clock, so they ring on time even while the browser throttles timers in a hidden tab.
import { state } from './state.js';
import { soundBlockedBtn } from './dom.js';
import { CHIME_MP3_BASE64 } from './chimeData.js';

const ctx = new AudioContext();

let chimeBuffer = null;
const mp3Bytes = Uint8Array.from(atob(CHIME_MP3_BASE64), c => c.charCodeAt(0));
ctx.decodeAudioData(mp3Bytes.buffer).then(buffer => {
  chimeBuffer = buffer;
  scheduleChimes(wantedChimes);
});

// Chimes scheduled on the audio clock, by id: { source, when } with `when` in ctx.currentTime units
const scheduled = new Map();
// The chimes the timer last asked for, [{ id, at }] with `at` a Date.now() timestamp
let wantedChimes = [];

function ringAt(when) {
  const source = ctx.createBufferSource();
  source.buffer = chimeBuffer;
  source.connect(ctx.destination);
  source.start(when);
  return source;
}

// Cancels scheduled chimes that haven't started ringing yet
function cancelPending() {
  for (const [id, { source, when }] of scheduled) {
    if (when > ctx.currentTime) source.stop();
    scheduled.delete(id);
  }
}

// Rings right now
export function playChime() {
  if (!chimeBuffer) return;
  if (ctx.state === 'running') {
    ringAt(ctx.currentTime);
    return;
  }
  // Not unlocked yet: ring as soon as it is, unless that takes so long the chime would be stale
  const requestedAt = Date.now();
  ctx.resume().then(() => {
    if (Date.now() - requestedAt < 2000) ringAt(ctx.currentTime);
  });
}

// Makes the scheduled chimes match `chimes`, [{ id, at }] with `at` a Date.now() timestamp in the future.
// Cheap to call on every tick: it only reschedules a chime when the audio clock drifted from the wall clock.
export function scheduleChimes(chimes) {
  wantedChimes = chimes;
  if (!chimeBuffer || ctx.state !== 'running') return;

  const now = Date.now();
  const ids = new Set();
  for (const { id, at } of chimes) {
    const existing = scheduled.get(id);
    // A chime whose moment has passed is left to chimesDue, which knows whether it rang
    if (at <= now) {
      if (existing) ids.add(id);
      continue;
    }
    ids.add(id);
    const when = ctx.currentTime + (at - now) / 1000;
    if (existing && Math.abs(existing.when - when) < 0.25) continue;
    if (existing) existing.source.stop();
    scheduled.set(id, { source: ringAt(when), when });
  }
  for (const [id, { source, when }] of scheduled) {
    if (ids.has(id)) continue;
    if (when > ctx.currentTime) source.stop();
    scheduled.delete(id);
  }
}

export function cancelChimes() {
  wantedChimes = [];
  cancelPending();
}

// Called when the timer has passed the moments of chimes `ids`. Rings now, unless the audio clock
// already rang them on time (or is about to, it can lag the wall clock by a few milliseconds).
export function chimesDue(ids) {
  let missed = false;
  for (const id of ids) {
    const entry = scheduled.get(id);
    scheduled.delete(id);
    if (entry && ctx.state === 'running' && entry.when <= ctx.currentTime + 1) continue;
    if (entry) entry.source.stop();
    missed = true;
  }
  if (missed) playChime();
}

// Browsers only let audio start after the user interacted with the page (and may suspend it later,
// e.g. iOS during a call), so every interaction tries to unlock it
function unlock() {
  if (ctx.state !== 'running') ctx.resume();
}
['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'].forEach(type => {
  document.addEventListener(type, unlock, true);
});

// A timer running while audio is locked would stay silent, so say so instead of failing quietly
export function updateSoundBlockedWarning() {
  soundBlockedBtn.hidden = !(state.isRunning && ctx.state !== 'running');
}

ctx.addEventListener('statechange', () => {
  updateSoundBlockedWarning();
  if (ctx.state === 'running') {
    scheduleChimes(wantedChimes);
  } else {
    // The audio clock stops while suspended, so anything scheduled on it would ring late
    cancelPending();
  }
});
