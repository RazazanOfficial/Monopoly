export const STORAGE_KEY = 'monopoly-web-local-v5';

export const drawerLabels = {
  players: 'بازیکن‌ها',
  assets: 'دارایی‌ها',
  log: 'رویدادها',
  controls: 'کنترل بازی',
};

export const SOUND_FILES = {
  diceRoll: '/sounds/dice-roll.mp3',
  diceDouble: '/sounds/dice-double.mp3',
  tileStep: '/sounds/tile-step.mp3',
  buyPrompt: '/sounds/buy-prompt.mp3',
  cardReveal: '/sounds/card-reveal.mp3',
  moneyGain: '/sounds/money-gain.mp3',
  moneyLoss: '/sounds/money-loss.mp3',
  jailHit: '/sounds/jail-hit.mp3',
};

export const LOG_TONE_STYLES = {
  payment: { background: 'linear-gradient(180deg,#7f1d1d 0%,#450a0a 100%)', borderColor: 'rgba(248,113,113,0.55)', color: '#ffffff', useDarkText: false },
  purchase: { background: 'linear-gradient(180deg,#065f46 0%,#022c22 100%)', borderColor: 'rgba(52,211,153,0.55)', color: '#ffffff', useDarkText: false },
  success: { background: 'linear-gradient(180deg,#166534 0%,#052e16 100%)', borderColor: 'rgba(74,222,128,0.55)', color: '#ffffff', useDarkText: false },
  warning: { background: 'linear-gradient(180deg,#b45309 0%,#78350f 100%)', borderColor: 'rgba(251,191,36,0.5)', color: '#ffffff', useDarkText: false },
  jail: { background: 'linear-gradient(180deg,#92400e 0%,#78350f 100%)', borderColor: 'rgba(251,191,36,0.42)', color: '#ffffff', useDarkText: false },
  notice: { background: 'linear-gradient(180deg,#334155 0%,#0f172a 100%)', borderColor: 'rgba(148,163,184,0.4)', color: '#ffffff', useDarkText: false },
  neutral: { background: 'linear-gradient(180deg,#334155 0%,#0f172a 100%)', borderColor: 'rgba(148,163,184,0.4)', color: '#ffffff', useDarkText: false },
  info: { background: 'linear-gradient(180deg,#334155 0%,#0f172a 100%)', borderColor: 'rgba(148,163,184,0.4)', color: '#ffffff', useDarkText: false },
  auction: { background: 'linear-gradient(180deg,#581c87 0%,#2e1065 100%)', borderColor: 'rgba(216,180,254,0.45)', color: '#ffffff', useDarkText: false },
  trade: { background: 'linear-gradient(180deg,#0f766e 0%,#134e4a 100%)', borderColor: 'rgba(94,234,212,0.45)', color: '#ffffff', useDarkText: false },
  danger: { background: 'linear-gradient(180deg,#9f1239 0%,#500724 100%)', borderColor: 'rgba(251,113,133,0.45)', color: '#ffffff', useDarkText: false },
};
