// Entry point: wires up event listeners and boots the app
import { state } from './state.js';
import {
  applySettingsBtn, startStopBtn, menuBtn,
  stopTimerBtn, closeMenuBtn, copyLinkBtn, menuOverlay, themeOptions, fontOptions, viewOptions,
  sessionsInput, startWithRestCheckbox,
} from './dom.js';
import { saveTimerConfig, saveTimerProgress } from './storage.js';
import { startNewTimer, startTimer, stopTimer, restoreTimerProgress } from './timer.js';
import {
  openMenu, closeMenu, chooseTheme, applyFont, applyView, goToSetup,
  saveToTimersList, renderSavedTimers, renderInputTiles, copyTimerLink, loadSettings,
} from './ui.js';
import { setupAdjust } from './adjust.js';
import { setupInstallPrompt, registerServiceWorker } from './pwa.js';

// ----- Timer controls -----

applySettingsBtn.addEventListener('click', () => {
  if (startNewTimer()) {
    saveTimerConfig();
    saveToTimersList();
  }
});

startStopBtn.addEventListener('click', () => {
  if (state.isRunning) {
    stopTimer();
  } else {
    startTimer();
  }
});

setupAdjust();

// ----- Menu -----

menuBtn.addEventListener('click', openMenu);
stopTimerBtn.addEventListener('click', goToSetup);
closeMenuBtn.addEventListener('click', closeMenu);
themeOptions.forEach(option => option.addEventListener('change', chooseTheme));
fontOptions.forEach(option => option.addEventListener('change', applyFont));
viewOptions.forEach(option => option.addEventListener('change', applyView));

// Close menu when clicking outside
menuOverlay.addEventListener('click', (e) => {
  if (e.target === menuOverlay) closeMenu();
});

// ----- Setup screen -----

copyLinkBtn.addEventListener('click', () => copyTimerLink(copyLinkBtn));
sessionsInput.addEventListener('input', renderInputTiles);
startWithRestCheckbox.addEventListener('change', renderInputTiles);

// ----- Boot -----

loadSettings();
renderSavedTimers();

// A "?50 10 50 10" or "?rest:10 50" query opens that timer directly
function handleUrlQuery() {
  const query = window.location.search.slice(1);
  if (!query) return false;

  // Spaces might be encoded as %20 or +
  let sessions = decodeURIComponent(query.replace(/\+/g, ' '));

  const startWithRest = sessions.startsWith('rest:');
  if (startWithRest) {
    sessions = sessions.slice(5);
  }

  sessionsInput.value = sessions;
  startWithRestCheckbox.checked = startWithRest;

  if (!startNewTimer()) return false;

  // Remove query from URL without reload
  history.replaceState({}, '', window.location.pathname);
  return true;
}

// Handle URL query first, otherwise restore timer progress
if (!handleUrlQuery()) {
  restoreTimerProgress();
}
renderInputTiles();

// Save timer progress when page is hidden/closing
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && state.blocks.length > 0) {
    saveTimerProgress();
  }
});

setupInstallPrompt();
registerServiceWorker();
