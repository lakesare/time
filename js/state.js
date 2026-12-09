// Mutable app state shared between modules
export const state = {
  isRunning: false,
  timerStarted: false,
  currentBlockIndex: 0,
  interval: null,
  // While running, where the timer was when it was last started or resumed: the timer's
  // position is recomputed from these and the wall clock on every tick
  runStartedAt: 0,
  runStartIndex: 0,
  runStartRemaining: [],
  timeRemaining: [],
  blocks: [],
  maxDuration: 0,
  wakeLock: null,
  deferredPrompt: null,
};
