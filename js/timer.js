// Timer blocks, ticking, start/stop/reset and restoring saved progress
import { state } from './state.js';
import {
  timerBlocks, setupPanel, timerSection, startStopBtn, currentTime, themeColor,
  sessionsInput, startWithRestCheckbox, showWorkNumbersCheckbox,
} from './dom.js';
import { clearTimerProgress, loadTimerProgress } from './storage.js';
import { buildDial, updateDial } from './dial.js';
import { updateDust } from './dust.js';
import { requestWakeLock, releaseWakeLock } from './pwa.js';
import { playChime, scheduleChimes, cancelChimes, chimesDue, updateSoundBlockedWarning } from './sound.js';

export function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// ----- Building blocks -----

// Parses the sessions input ("50 10 20s 5sec") into seconds. Minutes by default.
export function parseDurations(input) {
  return input.trim().split(/\s+/).map(token => {
    if (token.endsWith('sec')) {
      const num = parseInt(token.slice(0, -3));
      return !isNaN(num) && num > 0 ? num : null;
    } else if (token.endsWith('s')) {
      const num = parseInt(token.slice(0, -1));
      return !isNaN(num) && num > 0 ? num : null;
    } else {
      const num = parseInt(token);
      return !isNaN(num) && num > 0 ? num * 60 : null;
    }
  }).filter(d => d !== null);
}

// Rebuilds all blocks from the sessions input. Returns false if the input is invalid.
export function generateTimerBlocks() {
  const durations = parseDurations(sessionsInput.value);

  if (durations.length === 0) {
    alert('Please enter at least one duration');
    return false;
  }

  timerBlocks.innerHTML = '';
  state.blocks = [];
  state.timeRemaining = [];

  const startWithRest = startWithRestCheckbox.checked;
  const showWorkNumbers = showWorkNumbersCheckbox.checked;

  let firstWorkSeen = false;
  durations.forEach((duration, index) => {
    const type = startWithRest
      ? (index % 2 === 0 ? 'rest' : 'work')
      : (index % 2 === 0 ? 'work' : 'rest');
    const typeCount = startWithRest
      ? (type === 'work' ? Math.floor((index + 1) / 2) : Math.floor(index / 2) + 1)
      : (Math.floor(index / 2) + 1);
    const isFirstWork = type === 'work' && !firstWorkSeen;
    if (type === 'work') firstWorkSeen = true;
    createBlock(type, typeCount, duration, index, isFirstWork, showWorkNumbers);
  });

  state.blocks = document.querySelectorAll('.timer-block');
  buildDial();
  return true;
}

function createBlock(type, number, duration, index, isFirstWork = false, showWorkNumbers = true) {
  const block = document.createElement('div');
  block.className = `timer-block ${type}${isFirstWork ? ' first-work' : ''}`;
  block.dataset.index = index;
  block.dataset.duration = duration;

  const label = type === 'work'
    ? (showWorkNumbers ? `Work (${number})` : `Work`)
    : `Rest`;

  const content = `
    <div class="block-content">
      <span class="block-label">
        <svg aria-hidden="true"><use href="#${type === 'work' ? 'symbolWork' : 'symbolRest'}"/></svg>
        <span>${label}</span>
      </span>
      <span class="block-time">${formatTime(duration)}</span>
    </div>
  `;
  // The colored fill has its own copy of the text and is cut off where the remaining time ends,
  // so the text is readable both on the fill and next to it
  block.innerHTML = `
    <div class="block-channel">
      ${content}
      <div class="block-fill" aria-hidden="true">${content}</div>
    </div>
  `;

  timerBlocks.appendChild(block);
  state.timeRemaining[index] = duration;
}

// Rebuilds the blocks with the current display settings, keeping timer state intact
export function regenerateBlocksWithSettings() {
  const showWorkNumbers = showWorkNumbersCheckbox.checked;

  const blockData = Array.from(state.blocks).map(block => ({
    duration: parseInt(block.dataset.duration),
    type: block.classList.contains('work') ? 'work' : 'rest',
    isCompleted: block.classList.contains('completed'),
  }));
  const savedTimeRemaining = [...state.timeRemaining];

  timerBlocks.innerHTML = '';

  let firstWorkSeen = false;
  blockData.forEach((data, index) => {
    const typeCount = blockData.slice(0, index + 1).filter(b => b.type === data.type).length;
    const isFirstWork = data.type === 'work' && !firstWorkSeen;
    if (data.type === 'work') firstWorkSeen = true;
    createBlock(data.type, typeCount, data.duration, index, isFirstWork, showWorkNumbers);
  });

  // createBlock overwrites timeRemaining, so restore it
  state.timeRemaining = savedTimeRemaining;

  state.blocks = document.querySelectorAll('.timer-block');
  state.blocks.forEach((block, index) => {
    if (blockData[index].isCompleted) {
      markBlockCompleted(block);
    } else if (index === state.currentBlockIndex) {
      updateBlockDisplay(index);
      if (state.timerStarted || state.isRunning) {
        block.classList.add('active');
      }
    }
  });
}

// ----- Display updates -----

function setBlockTime(block, text) {
  block.querySelectorAll('.block-time').forEach(el => { el.textContent = text; });
}

function markBlockCompleted(block) {
  block.classList.add('completed');
  block.style.setProperty('--remaining', '0%');
  setBlockTime(block, '✓');
}

function showCurrentTime(seconds) {
  const text = formatTime(seconds);
  currentTime.textContent = text;
  // "120:00" needs a smaller font than "50:00" to fit in the dial
  currentTime.classList.toggle('long', text.length > 5);
}

// The button is a latch: it stays pressed in while the timer runs
function setStartStopLabel(label) {
  startStopBtn.textContent = label;
  startStopBtn.classList.toggle('pressed', label === 'Pause' || label === 'Completed');
}

export function updateBlockDisplay(index) {
  const block = state.blocks[index];
  const remaining = state.timeRemaining[index];

  setBlockTime(block, formatTime(remaining));
  block.style.setProperty('--remaining', `${(remaining / block.dataset.duration) * 100}%`);
  showCurrentTime(remaining);
  updateDial();
}

export function updateRestMode() {
  const { blocks, currentBlockIndex } = state;
  const inRest = currentBlockIndex < blocks.length && blocks[currentBlockIndex].classList.contains('rest');
  document.body.classList.toggle('rest-mode', inRest);
  updateDust();
}

// ----- Screens -----

// The browser's own bars take the color of the screen
export function updateThemeColor() {
  const velvet = getComputedStyle(document.documentElement).getPropertyValue('--velvet-2').trim();
  themeColor.content = document.body.classList.contains('screen-timer') ? velvet : '#f5f1e8';
}

function switchToTimerScreen() {
  setupPanel.classList.add('hidden');
  timerSection.classList.remove('hidden');
  document.body.classList.add('screen-timer');
  updateThemeColor();
}

// Switches from the setup panel to a fresh, not yet started timer
export function showTimerScreen() {
  switchToTimerScreen();
  state.currentBlockIndex = 0;
  state.isRunning = false;
  state.timerStarted = false;
  setStartStopLabel('Start');
  startStopBtn.disabled = false;
}

export function showSetupScreen() {
  setupPanel.classList.remove('hidden');
  timerSection.classList.add('hidden');
  document.body.classList.remove('screen-timer');
  updateThemeColor();
  document.body.classList.remove('rest-mode');
}

// ----- Running -----

// Moves `seconds` forward from block `index`, crossing into later blocks as they run out.
// Mutates `timeRemaining` and returns the new block index.
function advance(timeRemaining, index, seconds) {
  while (index < timeRemaining.length && timeRemaining[index] <= seconds) {
    seconds -= timeRemaining[index];
    timeRemaining[index] = 0;
    index++;
  }
  if (index < timeRemaining.length) {
    timeRemaining[index] -= seconds;
  }
  return index;
}

// Schedules the chime at the end of every remaining block
function scheduleUpcomingChimes() {
  const chimes = [];
  let at = state.runStartedAt;
  for (let i = state.runStartIndex; i < state.blocks.length; i++) {
    at += state.runStartRemaining[i] * 1000;
    if (i >= state.currentBlockIndex) chimes.push({ id: i, at });
  }
  scheduleChimes(chimes);
}

function completeTimer() {
  state.isRunning = false;
  if (state.interval) {
    clearInterval(state.interval);
    state.interval = null;
  }
  cancelChimes();
  updateSoundBlockedWarning();
  setStartStopLabel('Completed');
  startStopBtn.disabled = true;
  currentTime.textContent = 'Completed!';
  currentTime.classList.remove('long');
  updateDial();
  document.body.classList.remove('rest-mode');
  document.body.classList.add('timer-completed');
  releaseWakeLock();
  clearTimerProgress();
}

// Recomputes where the timer is from the wall clock rather than counting ticks,
// because browsers delay and skip ticks in hidden tabs
function tick() {
  const { blocks } = state;
  const elapsed = Math.floor((Date.now() - state.runStartedAt) / 1000);
  const timeRemaining = [...state.runStartRemaining];
  const index = advance(timeRemaining, state.runStartIndex, elapsed);

  const finished = [];
  for (let i = state.currentBlockIndex; i < index; i++) {
    blocks[i].classList.remove('active');
    markBlockCompleted(blocks[i]);
    finished.push(i);
  }
  state.timeRemaining = timeRemaining;
  state.currentBlockIndex = index;
  if (finished.length > 0) chimesDue(finished);

  if (index >= blocks.length) {
    completeTimer();
    return;
  }
  if (finished.length > 0) {
    blocks[index].classList.add('active');
    updateRestMode();
  }
  updateBlockDisplay(index);
  scheduleUpcomingChimes();
}

export function startTimer(silent = false) {
  if (state.isRunning) return;

  state.isRunning = true;
  state.timerStarted = true;
  state.runStartedAt = Date.now();
  state.runStartIndex = state.currentBlockIndex;
  state.runStartRemaining = [...state.timeRemaining];
  setStartStopLabel('Pause');
  document.body.classList.remove('timer-completed');
  state.blocks[state.currentBlockIndex].classList.add('active');
  updateRestMode();
  requestWakeLock();

  // Play sound when starting or resuming (unless silent, e.g. on restore)
  if (!silent) playChime();
  scheduleUpcomingChimes();
  updateSoundBlockedWarning();

  state.interval = setInterval(tick, 250);
}

export function stopTimer() {
  if (state.isRunning) {
    // Catch up to this exact moment first. This can finish the timer.
    tick();
    if (!state.isRunning) return;
  }
  state.isRunning = false;
  setStartStopLabel('Resume');
  if (state.interval) {
    clearInterval(state.interval);
    state.interval = null;
  }
  cancelChimes();
  updateSoundBlockedWarning();
  releaseWakeLock();
}

export function resetTimer() {
  stopTimer();
  clearTimerProgress();
  showSetupScreen();
  state.currentBlockIndex = 0;
  startStopBtn.disabled = false;
  document.body.classList.remove('timer-completed');
  releaseWakeLock();
}

// Starts a brand new timer from the sessions input. Returns false if the input is invalid.
export function startNewTimer() {
  if (state.interval) {
    clearInterval(state.interval);
    state.interval = null;
  }
  cancelChimes();
  state.isRunning = false;
  document.body.classList.remove('rest-mode');
  document.body.classList.remove('timer-completed');
  releaseWakeLock();

  if (!generateTimerBlocks()) return false;

  showTimerScreen();
  if (state.timeRemaining.length > 0) {
    showCurrentTime(state.timeRemaining[0]);
    updateDial();
  }
  return true;
}

// ----- Restoring a timer that was in progress when the page was closed -----

export function restoreTimerProgress() {
  const progress = loadTimerProgress();
  if (!progress) return false;

  try {
    sessionsInput.value = progress.sessions;
    startWithRestCheckbox.checked = progress.startWithRest;

    if (!generateTimerBlocks()) {
      clearTimerProgress();
      return false;
    }

    state.timeRemaining = progress.timeRemaining;
    state.currentBlockIndex = progress.currentBlockIndex;

    // If the timer was running, subtract the time that passed while away
    if (progress.isRunning) {
      const away = Math.floor((Date.now() - progress.timestamp) / 1000);
      state.currentBlockIndex = advance(state.timeRemaining, state.currentBlockIndex, away);
    }

    // Timer completed while away
    if (state.currentBlockIndex >= state.blocks.length) {
      clearTimerProgress();
      return false;
    }

    switchToTimerScreen();

    state.blocks.forEach((block, index) => {
      if (index < state.currentBlockIndex) {
        markBlockCompleted(block);
      } else if (index === state.currentBlockIndex) {
        updateBlockDisplay(index);
      }
    });

    showCurrentTime(state.timeRemaining[state.currentBlockIndex]);

    state.timerStarted = progress.timerStarted || false;
    if (progress.isRunning) {
      startTimer(true);
    } else if (state.timerStarted) {
      setStartStopLabel('Resume');
      state.blocks[state.currentBlockIndex].classList.add('active');
      updateRestMode();
    } else {
      setStartStopLabel('Start');
    }

    return true;
  } catch (e) {
    console.error('Failed to restore timer progress:', e);
    clearTimerProgress();
    return false;
  }
}
