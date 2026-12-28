// The window that opens when a block is tapped: go to that session, and set how much of it is left
import { state } from './state.js';
import {
  adjustOverlay, adjustSymbol, adjustTitle, adjustTime, adjustBar, adjustSlider,
  adjustSteps, adjustConfirmBtn, adjustCancelBtn, timerBlocks,
} from './dom.js';
import { formatTime, goToSession } from './timer.js';

const MAX_SECONDS = 999 * 60;

let session = null; // The index of the session in the window, or null when it is closed
let duration = 0;
let seconds = 0;
let changed = false;
let followTimer = null;

function render() {
  const max = Math.max(duration, seconds);
  adjustTime.textContent = formatTime(seconds);
  adjustSlider.max = max;
  adjustSlider.value = seconds;
  adjustSlider.setAttribute('aria-valuetext', formatTime(seconds));
  adjustBar.style.setProperty('--remaining', `${seconds / max * 100}%`);
}

function change(value) {
  if (value <= 0 || value > MAX_SECONDS) return;
  seconds = value;
  changed = true;
  render();
}

function open(index) {
  const block = state.blocks[index];
  const isCurrent = index === state.currentBlockIndex;
  const isRest = block.classList.contains('rest');

  session = index;
  duration = Number(block.dataset.duration);
  // A finished session starts over, a later one hasn't started yet
  seconds = isCurrent ? state.timeRemaining[index] : duration;
  changed = false;

  adjustBar.classList.toggle('rest', isRest);
  adjustBar.classList.toggle('work', !isRest);
  adjustSymbol.setAttribute('href', isRest ? '#symbolRest' : '#symbolWork');
  adjustTitle.innerHTML = `${isRest ? 'Rest' : 'Work'}, <b>${index + 1}</b> of <b>${state.blocks.length}</b>`;
  adjustConfirmBtn.textContent = isCurrent ? 'Set time' : 'Go here';
  render();
  adjustOverlay.classList.add('visible');

  // Until the time is changed, keep up with a timer that is running
  clearInterval(followTimer);
  followTimer = setInterval(() => {
    if (changed || session !== state.currentBlockIndex) return;
    seconds = state.timeRemaining[session];
    render();
  }, 250);
}

function close() {
  clearInterval(followTimer);
  session = null;
  adjustOverlay.classList.remove('visible');
}

function confirm() {
  // Nothing to do for the current session if its time wasn't touched
  if (changed || session !== state.currentBlockIndex) goToSession(session, seconds);
  close();
}

export function setupAdjust() {
  const openFromEvent = (e) => {
    const block = e.target.closest('.timer-block');
    if (block) open(Number(block.dataset.index));
  };
  timerBlocks.addEventListener('click', openFromEvent);
  timerBlocks.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    openFromEvent(e);
  });

  adjustSlider.addEventListener('input', () => {
    // Whole minutes are enough for all but very short sessions
    const step = duration > 180 ? 60 : 1;
    change(Math.max(step, Math.round(adjustSlider.value / step) * step));
  });
  adjustSteps.forEach(button => {
    button.addEventListener('click', () => change(seconds + Number(button.dataset.minutes) * 60));
  });

  adjustConfirmBtn.addEventListener('click', confirm);
  adjustCancelBtn.addEventListener('click', close);
  adjustOverlay.addEventListener('click', (e) => {
    if (e.target === adjustOverlay) close();
  });
}
