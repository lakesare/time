// Everything that reads or writes localStorage
import { state } from './state.js';
import {
  sessionsInput, startWithRestCheckbox, themeOptions, fontOptions, viewOptions,
} from './dom.js';

// ----- Theme -----

export function getTheme() {
  return Array.from(themeOptions).find(option => option.checked).value;
}

// What the colorful themes were called before
const OLD_NAMES = { slytherin: 'green', ravenclaw: 'blue', hufflepuff: 'yellow' };

export function loadTheme() {
  // 'gryffindor' is not carried over: it was the default, and was stored without being chosen
  const house = localStorage.getItem('house');
  if (house && house !== 'gryffindor') {
    localStorage.setItem('theme', OLD_NAMES[house] || house);
  }
  localStorage.removeItem('house');

  const theme = localStorage.getItem('theme');
  themeOptions.forEach(option => {
    if (option.value === theme) option.checked = true;
  });
}

export function saveTheme() {
  localStorage.setItem('theme', getTheme());
}

// ----- Font -----

export function getFont() {
  return Array.from(fontOptions).find(option => option.checked).value;
}

export function loadFont() {
  const font = localStorage.getItem('font');
  fontOptions.forEach(option => {
    if (option.value === font) option.checked = true;
  });
}

export function saveFont() {
  localStorage.setItem('font', getFont());
}

// ----- View: the circle or compact -----

export function isCompact() {
  return Array.from(viewOptions).find(option => option.checked).value === 'compact';
}

export function loadView() {
  const compact = localStorage.getItem('compact') === 'true';
  viewOptions.forEach(option => {
    option.checked = (option.value === 'compact') === compact;
  });
}

export function saveView() {
  localStorage.setItem('compact', isCompact());
}

// ----- Last timer configuration -----

export function loadTimerConfig() {
  const lastTimer = localStorage.getItem('lastTimer');
  const startWithRest = localStorage.getItem('startWithRest');

  if (lastTimer) {
    sessionsInput.value = lastTimer;
  }
  if (startWithRest !== null) {
    startWithRestCheckbox.checked = startWithRest === 'true';
  }
}

export function saveTimerConfig() {
  localStorage.setItem('lastTimer', sessionsInput.value);
  localStorage.setItem('startWithRest', startWithRestCheckbox.checked);
}

// ----- Saved timers list -----

export function getSavedTimers() {
  const saved = localStorage.getItem('savedTimers');
  return saved ? JSON.parse(saved) : [];
}

export function setSavedTimers(savedTimers) {
  localStorage.setItem('savedTimers', JSON.stringify(savedTimers));
}

// Adds the current timer to the saved list. Returns true if the list changed.
export function addCurrentTimerToSavedList() {
  const sessions = sessionsInput.value.trim();
  const startWithRest = startWithRestCheckbox.checked;

  if (!sessions) return false;

  let savedTimers = getSavedTimers();
  const timerObj = { sessions, startWithRest };

  const exists = savedTimers.some(t =>
    t.sessions === timerObj.sessions && t.startWithRest === timerObj.startWithRest
  );
  if (exists) return false;

  // Newest first, keep only the last 10
  savedTimers.unshift(timerObj);
  if (savedTimers.length > 10) {
    savedTimers = savedTimers.slice(0, 10);
  }
  setSavedTimers(savedTimers);
  return true;
}

// ----- Timer progress (so a closed tab can resume where it was) -----

export function saveTimerProgress() {
  // Only save if we have valid state
  const { timeRemaining } = state;
  if (timeRemaining.length === 0 || timeRemaining.some(t => typeof t !== 'number' || isNaN(t))) {
    return;
  }

  const progress = {
    timeRemaining,
    // Not always what is in `sessions`: a session can be made longer while the timer runs
    durations: Array.from(state.blocks).map(block => Number(block.dataset.duration)),
    currentBlockIndex: state.currentBlockIndex,
    isRunning: state.isRunning,
    timerStarted: state.timerStarted,
    timestamp: Date.now(),
    sessions: sessionsInput.value,
    startWithRest: startWithRestCheckbox.checked,
  };
  localStorage.setItem('timerProgress', JSON.stringify(progress));
}

export function clearTimerProgress() {
  localStorage.removeItem('timerProgress');
}

// Returns the saved progress, or null if there is none or it is malformed
export function loadTimerProgress() {
  const saved = localStorage.getItem('timerProgress');
  if (!saved) return null;

  try {
    const progress = JSON.parse(saved);
    if (!progress.sessions ||
      !Array.isArray(progress.timeRemaining) ||
      progress.timeRemaining.length === 0 ||
      progress.timeRemaining.some(t => typeof t !== 'number' || isNaN(t)) ||
      typeof progress.currentBlockIndex !== 'number') {
      clearTimerProgress();
      return null;
    }
    return progress;
  } catch (e) {
    console.error('Failed to parse timer progress:', e);
    clearTimerProgress();
    return null;
  }
}
