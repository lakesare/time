// Menu, display settings modal, color presets and the saved timers list
import { state } from './state.js';
import {
  menuOverlay, settingsModal,
  largeTimeCheckbox, showWorkNumbersCheckbox, workColorPicker, colorPresets,
  sessionsInput, sessionsInputTiles, startWithRestCheckbox, savedTimersSection, savedTimersList,
} from './dom.js';
import {
  loadDisplaySettings, saveDisplaySettings, loadTimerConfig,
  getSavedTimers, setSavedTimers, addCurrentTimerToSavedList, clearTimerProgress,
} from './storage.js';
import { parseDurations, regenerateBlocksWithSettings, showSetupScreen, stopTimer } from './timer.js';

// ----- Menu -----

export function openMenu() {
  menuOverlay.classList.add('visible');
}

export function closeMenu() {
  menuOverlay.classList.remove('visible');
}

// ----- Display settings modal -----

export function openSettingsModal() {
  closeMenu();
  settingsModal.classList.add('visible');
}

export function closeSettingsModal() {
  applyDisplaySettings();
  settingsModal.classList.remove('visible');
}

// Whether light text is easier to read than dark text on a "#rrggbb" color
function isDark(color) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

export function applyDisplaySettings() {
  document.body.classList.toggle('setting-large-time', largeTimeCheckbox.checked);
  document.documentElement.style.setProperty('--work', workColorPicker.value);
  document.documentElement.style.setProperty('--on-work', isDark(workColorPicker.value) ? '#f6e2c4' : '#331f08');

  // Regenerate blocks if a timer exists, to apply "show work numbers"
  if (state.blocks.length > 0) {
    regenerateBlocksWithSettings();
  }

  saveDisplaySettings();
}

export function updateSelectedColorPreset() {
  const currentColor = workColorPicker.value.toLowerCase();
  colorPresets.forEach(preset => {
    const isCurrent = preset.getAttribute('data-color').toLowerCase() === currentColor;
    preset.classList.toggle('selected', isCurrent);
  });
}

export function selectColorPreset(preset) {
  workColorPicker.value = preset.getAttribute('data-color');
  applyDisplaySettings();
  updateSelectedColorPreset();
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
  container.innerHTML = '';

  parseDurations(sessions).forEach((seconds, index) => {
    const isRest = (index % 2 === 0) === startWithRest;
    const tile = document.createElement('span');
    tile.className = `session-tile ${isRest ? 'rest' : 'work'}`;
    tile.style.setProperty('--minutes', seconds / 60);
    tile.textContent = seconds % 60 === 0 ? seconds / 60 : `${seconds}s`;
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
    chip.style.cursor = 'pointer';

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
  loadDisplaySettings();
  loadTimerConfig();
  applyDisplaySettings();
}
