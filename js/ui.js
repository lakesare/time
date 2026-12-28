// Menu, theme, font and the saved timers list
import { state } from './state.js';
import {
  menuOverlay,
  sessionsInput, sessionsInputTiles, startWithRestCheckbox, savedTimersSection, savedTimersList,
} from './dom.js';
import {
  loadTheme, saveTheme, getTheme, loadFont, saveFont, getFont, loadView, saveView, isCompact, loadTimerConfig,
  getSavedTimers, setSavedTimers, addCurrentTimerToSavedList, clearTimerProgress,
} from './storage.js';
import { parseDurations, showSetupScreen, stopTimer, updateThemeColor } from './timer.js';
import { colorDust, updateDust } from './dust.js';

// ----- Menu -----

export function openMenu() {
  menuOverlay.classList.add('visible');
}

export function closeMenu() {
  menuOverlay.classList.remove('visible');
}

// ----- Theme -----

export function applyTheme() {
  document.documentElement.dataset.theme = getTheme();
  colorDust();
  updateThemeColor();
}

// Only a chosen theme is stored, so that the default can change
export function chooseTheme() {
  applyTheme();
  saveTheme();
}

// ----- Font of the titles, labels and buttons -----

export function applyFont() {
  document.documentElement.dataset.font = getFont();
  saveFont();
}

// ----- Compact mode: a low window with the number instead of the dial -----

export function applyView() {
  document.body.classList.toggle('compact', isCompact());
  updateDust();
  saveView();
}

// ----- Setup screen -----

// "STOP THIS TIMER": abandon the current timer and go back to the setup screen
export function goToSetup() {
  closeMenu();
  if (state.isRunning) stopTimer();
  clearTimerProgress();
  state.blocks = [];
  state.timeRemaining = [];
  state.timerStarted = false;
  showSetupScreen();
  renderSavedTimers();
}

export function saveToTimersList() {
  if (addCurrentTimerToSavedList()) {
    renderSavedTimers();
  }
}

// Fills `container` with a row of tiles, one per session. Work and rest differ by color, and widths
// are proportional to the durations.
function renderSessionTiles(container, sessions, startWithRest) {
  const durations = parseDurations(sessions);
  container.innerHTML = '';
  container.style.setProperty('--count', durations.length);

  durations.forEach((seconds, index) => {
    const isRest = (index % 2 === 0) === startWithRest;
    const tile = document.createElement('span');
    tile.className = `session-tile ${isRest ? 'rest' : 'work'}`;
    tile.style.setProperty('--minutes', seconds / 60);
    const text = String(seconds % 60 === 0 ? seconds / 60 : `${seconds}s`);
    tile.innerHTML = `<span>${text}</span>`;
    tile.style.setProperty('--characters', text.length);
    tile.title = isRest ? 'Rest' : 'Work';
    container.appendChild(tile);
  });
}

// Shows what is typed into the sessions input. Call after changing the input or the checkbox from code.
export function renderInputTiles() {
  renderSessionTiles(sessionsInputTiles, sessionsInput.value, startWithRestCheckbox.checked);
}

export function renderSavedTimers() {
  const savedTimers = getSavedTimers();

  if (savedTimers.length === 0) {
    savedTimersSection.style.display = 'none';
    return;
  }

  savedTimersSection.style.display = 'block';
  savedTimersList.innerHTML = '';

  savedTimers.forEach((timer, index) => {
    const chip = document.createElement('div');
    chip.className = 'saved-timer-chip';

    const tiles = document.createElement('div');
    tiles.className = 'session-tiles';
    renderSessionTiles(tiles, timer.sessions, timer.startWithRest);

    const deleteBtn = document.createElement('span');
    deleteBtn.className = 'saved-timer-delete';
    deleteBtn.textContent = '×';
    deleteBtn.title = 'Delete this timer';

    // Load timer on chip click (excluding delete button)
    chip.addEventListener('click', (e) => {
      if (e.target === deleteBtn) return;
      sessionsInput.value = timer.sessions;
      startWithRestCheckbox.checked = timer.startWithRest;
      renderInputTiles();
    });

    deleteBtn.addEventListener('click', () => deleteSavedTimer(index));

    chip.appendChild(tiles);
    chip.appendChild(deleteBtn);
    savedTimersList.appendChild(chip);
  });
}

function deleteSavedTimer(index) {
  const savedTimers = getSavedTimers();
  savedTimers.splice(index, 1);
  setSavedTimers(savedTimers);
  renderSavedTimers();
}

// Copies a link that opens this timer directly
export function copyTimerLink(copyLinkBtn) {
  const sessions = sessionsInput.value.trim();
  if (!sessions) return;

  const prefix = startWithRestCheckbox.checked ? 'rest:' : '';
  const url = window.location.origin + window.location.pathname + '?' + prefix + encodeURIComponent(sessions);

  navigator.clipboard.writeText(url).then(() => {
    const originalText = copyLinkBtn.textContent;
    copyLinkBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyLinkBtn.textContent = originalText;
    }, 1500);
  });
}

// ----- Initial load -----

export function loadSettings() {
  loadTheme();
  loadTimerConfig();
  applyTheme();
  loadFont();
  applyFont();
  loadView();
  applyView();
}
