// Handles to every DOM element the app touches
const $ = (id) => document.getElementById(id);

export const menuOverlay = $('menuOverlay');
export const setupPanel = $('setupPanel');
export const timerSection = $('timerSection');
export const timerBlocks = $('timerBlocks');
export const applySettingsBtn = $('applySettingsBtn');
export const stopTimerBtn = $('stopTimerBtn');
export const closeMenuBtn = $('closeMenuBtn');
export const startStopBtn = $('startStopBtn');
export const menuBtn = $('menuBtn');
export const currentTime = $('currentTime');
export const dial = $('dial');
export const dialRing = $('dialRing');
export const dialNeedle = $('dialNeedle');
export const dialLabel = $('dialLabel');
export const dustBack = $('dustBack');
export const dustFront = $('dustFront');
export const dustFace = $('dustFace');
export const adjustOverlay = $('adjustOverlay');
export const adjustSymbol = $('adjustSymbol');
export const adjustTitle = $('adjustTitle');
export const adjustTime = $('adjustTime');
export const adjustBar = $('adjustBar');
export const adjustSlider = $('adjustSlider');
export const adjustSteps = document.querySelectorAll('.adjust-steps button');
export const adjustConfirmBtn = $('adjustConfirmBtn');
export const adjustCancelBtn = $('adjustCancelBtn');
export const themeColor = document.querySelector('meta[name="theme-color"]');
export const soundBlockedBtn = $('soundBlockedBtn');
export const installButton = $('installButton');
export const copyLinkBtn = $('copyLinkBtn');

export const sessionsInput = $('sessionsInput');
export const sessionsInputTiles = $('sessionsInputTiles');
export const startWithRestCheckbox = $('startWithRestCheckbox');
export const compactCheckbox = $('compactCheckbox');
export const houseOptions = document.querySelectorAll('input[name="house"]');
export const fontOptions = document.querySelectorAll('input[name="font"]');

export const savedTimersSection = $('savedTimersSection');
export const savedTimersList = $('savedTimersList');
