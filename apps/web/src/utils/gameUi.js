import { LOG_TONE_STYLES } from '../config/gameUi.js';
import { formatMoney } from '../components/constants.jsx';

export const extractDisplayPositions = (players) => players.map((player) => player.position);
export const formatBurstAmount = (amount) => `${amount > 0 ? '+' : ''}${formatMoney(amount)}`;

export const getMoneyHighlightClass = (amount, useDarkText) => {
  if (amount == null) return useDarkText ? 'text-slate-950' : 'text-white';
  if (amount >= 0) return useDarkText ? 'text-emerald-800' : 'text-emerald-300';
  return useDarkText ? 'text-rose-800' : 'text-rose-300';
};

export const getPendingRows = (tile) => {
  if (!tile) return [];
  if (tile.type === 'property') {
    return [
      { label: 'اجاره پایه', value: tile.rentTable?.[0] },
      { label: 'اجاره با ست', value: tile.rentTable?.[0] ? tile.rentTable[0] * 2 : null },
      { label: 'خانه ۱', value: tile.rentTable?.[1] },
      { label: 'خانه ۲', value: tile.rentTable?.[2] },
      { label: 'خانه ۳', value: tile.rentTable?.[3] },
      { label: 'هتل', value: tile.rentTable?.[4] },
      { type: 'divider', label: 'درآمد مالک' },
      { label: 'سود هر خانه', value: tile.houseProfit, money: true },
      { label: 'سود هر هتل', value: tile.hotelProfit, money: true },
    ];
  }
  if (tile.type === 'railroad') {
    return [
      { label: '۱ ایستگاه', value: tile.rentTable?.[0] },
      { label: '۲ ایستگاه', value: tile.rentTable?.[1] },
      { label: '۳ ایستگاه', value: tile.rentTable?.[2] },
      { label: '۴ ایستگاه', value: tile.rentTable?.[3] },
    ];
  }
  if (tile.type === 'utility') {
    return [
      { label: '۱ شرکت خدماتی', value: '۴× عدد تاس' },
      { label: '۲ شرکت خدماتی', value: '۱۰× عدد تاس' },
    ];
  }
  return [];
};

export const getLogToneStyle = (tone) => LOG_TONE_STYLES[tone] || LOG_TONE_STYLES.neutral;
