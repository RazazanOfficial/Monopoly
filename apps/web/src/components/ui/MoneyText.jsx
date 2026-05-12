import { formatMoney } from '../constants.jsx';

export default function MoneyText({ amount }) {
  const colorClass = amount >= 0 ? 'text-emerald-800' : 'text-rose-800';
  return <span className={`font-black ${colorClass}`}>{formatMoney(amount)}</span>;
}
