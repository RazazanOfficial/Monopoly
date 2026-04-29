import { formatMoney } from '../constants.jsx';

export default function MoneyText({ amount }) {
  const colorClass = amount >= 0 ? 'text-emerald-300' : 'text-rose-300';
  return <span className={`font-black ${colorClass}`}>{formatMoney(amount)}</span>;
}
