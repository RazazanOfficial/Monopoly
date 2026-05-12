/* eslint-disable react-refresh/only-export-components */
import { FaTrain, FaQuestion, FaGift, FaCoins, FaLightbulb, FaWater, FaCar, FaGavel, FaPlay, FaLock, FaHome } from 'react-icons/fa';
import { boardData as rawBoardData, getTilePosition, getTileSide, formatMoney, GROUP_CONFIG } from '../game/board.js';

export const styles = {
  brown: { text: 'text-[#7c4a2a]', border: 'border-[#7c4a2a]', bg: 'bg-[#f6e8db]', stripe: 'bg-[#8b5a3d]', surface: 'from-[#fcf6ef] to-[#e9d9c8]' },
  lightBlue: { text: 'text-[#1d8fe1]', border: 'border-[#1d8fe1]', bg: 'bg-[#edf8ff]', stripe: 'bg-[#7cd3ff]', surface: 'from-[#f8fcff] to-[#deefff]' },
  pink: { text: 'text-[#c33b87]', border: 'border-[#c33b87]', bg: 'bg-[#fff1f7]', stripe: 'bg-[#ee8dc2]', surface: 'from-[#fff9fc] to-[#fde3ef]' },
  orange: { text: 'text-[#cd6f1f]', border: 'border-[#cd6f1f]', bg: 'bg-[#fff4e8]', stripe: 'bg-[#ffab59]', surface: 'from-[#fffaf4] to-[#ffe2c3]' },
  red: { text: 'text-[#c94b46]', border: 'border-[#c94b46]', bg: 'bg-[#fff1f0]', stripe: 'bg-[#f36c62]', surface: 'from-[#fffafa] to-[#ffd9d5]' },
  yellow: { text: 'text-[#9d7a00]', border: 'border-[#cba90a]', bg: 'bg-[#fff9e4]', stripe: 'bg-[#ffd65c]', surface: 'from-[#fffdf5] to-[#fff0b5]' },
  green: { text: 'text-[#14795e]', border: 'border-[#14795e]', bg: 'bg-[#eefaf6]', stripe: 'bg-[#2fb48c]', surface: 'from-[#f8fffc] to-[#d9f4ea]' },
  darkBlue: { text: 'text-[#1f4ca7]', border: 'border-[#1f4ca7]', bg: 'bg-[#eef3ff]', stripe: 'bg-[#3369db]', surface: 'from-[#fafcff] to-[#dbe8ff]' },
  chance: { text: 'text-amber-900', border: 'border-amber-400', bg: 'bg-amber-50', stripe: 'bg-amber-400', surface: 'from-amber-50 to-amber-100' },
  chest: { text: 'text-sky-900', border: 'border-sky-400', bg: 'bg-sky-50', stripe: 'bg-sky-400', surface: 'from-sky-50 to-sky-100' },
  go: { text: 'text-emerald-900', border: 'border-emerald-500', bg: 'bg-emerald-50', stripe: 'bg-emerald-500', surface: 'from-emerald-50 to-emerald-100' },
  jail: { text: 'text-orange-900', border: 'border-orange-400', bg: 'bg-orange-50', stripe: 'bg-orange-400', surface: 'from-orange-50 to-orange-100' },
  parking: { text: 'text-cyan-900', border: 'border-cyan-400', bg: 'bg-cyan-50', stripe: 'bg-cyan-400', surface: 'from-cyan-50 to-cyan-100' },
  goToJail: { text: 'text-violet-900', border: 'border-violet-400', bg: 'bg-violet-50', stripe: 'bg-violet-400', surface: 'from-violet-50 to-violet-100' },
  railroad: { text: 'text-fuchsia-900', border: 'border-fuchsia-300', bg: 'bg-fuchsia-50', stripe: 'bg-fuchsia-400', surface: 'from-fuchsia-50 to-fuchsia-100' },
  utility: { text: 'text-slate-800', border: 'border-slate-300', bg: 'bg-slate-50', stripe: 'bg-slate-400', surface: 'from-slate-50 to-slate-100' },
  tax: { text: 'text-rose-900', border: 'border-rose-300', bg: 'bg-rose-50', stripe: 'bg-rose-400', surface: 'from-rose-50 to-rose-100' },
  bonus: { text: 'text-yellow-900', border: 'border-yellow-300', bg: 'bg-yellow-50', stripe: 'bg-yellow-400', surface: 'from-yellow-50 to-yellow-100' },
};

const iconMap = {
  train: <FaTrain />,
  question: <FaQuestion />,
  gift: <FaGift />,
  coins: <FaCoins />,
  lightbulb: <FaLightbulb />,
  water: <FaWater />,
  car: <FaCar />,
  gavel: <FaGavel />,
  play: <FaPlay />,
  lock: <FaLock />,
  home: <FaHome />,
};

export const boardData = rawBoardData.map((tile, index) => ({
  ...tile,
  index,
  style: styles[tile.styleKey] || styles.utility,
  icon: tile.type === 'property' && tile.iconKey ? iconMap[tile.iconKey] : null,
  bgIcon: tile.type === 'property' && tile.watermarkKey ? iconMap[tile.watermarkKey] : tile.type === 'property' && tile.iconKey ? iconMap[tile.iconKey] : null,
  priceLabel: typeof tile.price === 'number' ? formatMoney(tile.price) : tile.price,
  groupConfig: tile.group ? GROUP_CONFIG[tile.group] : null,
  side: getTileSide(index),
}));

export { getTilePosition, getTileSide, formatMoney, GROUP_CONFIG };
