export const STORAGE_KEY = 'monopoly-web-local-v5';
export const AUDIO_SETTINGS_KEY = 'monopoly-web-audio-settings-v1';
export const JAIL_BAIL_AMOUNT = 50;

export const DEFAULT_AUDIO_SETTINGS = {
  sfxVolume: 1,
  musicVolume: 0.7,
};

export const drawerLabels = {
  players: 'بازیکن‌ها',
  assets: 'دارایی‌ها',
  log: 'رویدادها',
  controls: 'کنترل بازی',
  rules: 'قوانین',
  settings: 'تنظیمات',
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
  auctionBid: '/sounds/auction-bid.mp3',
  auctionWithdraw: '/sounds/auction-withdraw.mp3',
  auctionWin: '/sounds/auction-win.mp3',
  autoRoll: '/sounds/auto-roll.mp3',
  autoEndTurn: '/sounds/auto-end-turn.mp3',
  purchaseSkip: '/sounds/purchase-skip.mp3',
  timerTick: '/sounds/timer-tick.mp3',
};

export const LOG_TONE_STYLES = {
  payment: { background: 'linear-gradient(180deg,#f3dfd8 0%,#e7c0b5 100%)', borderColor: 'rgba(186,108,87,0.45)', color: '#5a2f20', useDarkText: true },
  purchase: { background: 'linear-gradient(180deg,#dce9cf 0%,#bfd7ae 100%)', borderColor: 'rgba(94,135,74,0.4)', color: '#38512c', useDarkText: true },
  success: { background: 'linear-gradient(180deg,#ddeccf 0%,#c3d9aa 100%)', borderColor: 'rgba(90,130,70,0.42)', color: '#38512c', useDarkText: true },
  warning: { background: 'linear-gradient(180deg,#f5e8c7 0%,#e7d2a5 100%)', borderColor: 'rgba(177,133,63,0.45)', color: '#6f5327', useDarkText: true },
  jail: { background: 'linear-gradient(180deg,#eedfcb 0%,#e2c59e 100%)', borderColor: 'rgba(167,119,64,0.45)', color: '#6a461d', useDarkText: true },
  notice: { background: 'linear-gradient(180deg,#efe4d6 0%,#e3ceb8 100%)', borderColor: 'rgba(145,111,83,0.36)', color: '#5a3d2b', useDarkText: true },
  neutral: { background: 'linear-gradient(180deg,#efe4d6 0%,#e3ceb8 100%)', borderColor: 'rgba(145,111,83,0.36)', color: '#5a3d2b', useDarkText: true },
  info: { background: 'linear-gradient(180deg,#e3edf2 0%,#cadbe2 100%)', borderColor: 'rgba(99,128,144,0.34)', color: '#4b6470', useDarkText: true },
  auction: { background: 'linear-gradient(180deg,#ebe0ef 0%,#dac5e4 100%)', borderColor: 'rgba(125,98,149,0.34)', color: '#5d456d', useDarkText: true },
  trade: { background: 'linear-gradient(180deg,#deebe5 0%,#c5ddd4 100%)', borderColor: 'rgba(88,132,120,0.34)', color: '#44675d', useDarkText: true },
  danger: { background: 'linear-gradient(180deg,#f2dedd 0%,#e3bebd 100%)', borderColor: 'rgba(169,93,90,0.34)', color: '#6e3a39', useDarkText: true },
};

export const FALLBACK_LOG_REASONS = {
  info: 'شروع نوبت',
  notice: 'رویداد',
  neutral: 'رویداد',
  payment: 'پرداخت',
  purchase: 'خرید ملک',
  success: 'دریافت',
  warning: 'هشدار',
  jail: 'زندان',
  auction: 'مزایده',
  trade: 'معامله',
  danger: 'بحران',
};
