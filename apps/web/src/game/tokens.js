export const TOKEN_THEMES = {
  1: { id: 1, bg: '#111827', text: '#ffffff', accent: '#111827', strong: '#000000' },
  2: { id: 2, bg: '#f8fafc', text: '#111827', accent: '#e7edf5', strong: '#cbd5e1' },
  3: { id: 3, bg: '#8b5a2b', text: '#ffffff', accent: '#8b5a2b', strong: '#5b3718' },
  4: { id: 4, bg: '#38bdf8', text: '#111827', accent: '#38bdf8', strong: '#0ea5e9' },
  5: { id: 5, bg: '#f472b6', text: '#111827', accent: '#f472b6', strong: '#ec4899' },
  6: { id: 6, bg: '#2dd4bf', text: '#111827', accent: '#2dd4bf', strong: '#14b8a6' },
  7: { id: 7, bg: '#9333ea', text: '#ffffff', accent: '#9333ea', strong: '#7e22ce' },
  8: { id: 8, bg: '#fb923c', text: '#111827', accent: '#fb923c', strong: '#f97316' },
  9: { id: 9, bg: '#22c55e', text: '#111827', accent: '#22c55e', strong: '#16a34a' },
  10: { id: 10, bg: '#2563eb', text: '#ffffff', accent: '#2563eb', strong: '#1d4ed8' },
  11: { id: 11, bg: '#facc15', text: '#111827', accent: '#facc15', strong: '#eab308' },
  12: { id: 12, bg: '#ef4444', text: '#ffffff', accent: '#ef4444', strong: '#dc2626' },
};

export const getTokenTheme = (tokenId) => TOKEN_THEMES[tokenId] || TOKEN_THEMES[1];

export const ALL_TOKENS = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  img: `/assets/coin${index + 1}.jpg`,
  name: `Coin ${index + 1}`,
  theme: getTokenTheme(index + 1),
}));

export const PLAYER_COUNTS = [1, 2, 3, 4];

export const STARTING_MONEY = 1500;
export const PASS_GO_AMOUNT = 200;
export const JAIL_POSITION = 10;
export const GO_TO_JAIL_POSITION = 30;
