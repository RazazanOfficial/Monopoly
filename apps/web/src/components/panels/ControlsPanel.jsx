import { FaHandshake, FaRotateRight } from 'react-icons/fa6';
import MoneyText from '../ui/MoneyText.jsx';

export default function ControlsPanel({ activePlayer, diceValues, controlsMessage, canTrade, actionDisabled, hasPending, phase, onTradeOpen, onEndTurn, onNewGame }) {
  return (
    <div className="space-y-3" dir="rtl">
      <div className="rounded-[22px] border border-slate-700 bg-[linear-gradient(180deg,#111c2d_0%,#0c1522_100%)] p-4 text-sm leading-7 text-slate-200">
        <div>بازیکن فعلی: <span className="font-black text-white">{activePlayer.playerId}</span></div>
        <div>پول: <MoneyText amount={activePlayer.money} /></div>
        <div>عدد آخر: <span className="font-black text-white">{diceValues[0]} + {diceValues[1]}</span></div>
        <div className="mt-2 text-xs text-white/55">{controlsMessage}</div>
      </div>

      <button type="button" onClick={onTradeOpen} disabled={!canTrade || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${canTrade && !actionDisabled ? 'bg-cyan-300 text-slate-950 active:scale-[0.99]' : 'cursor-not-allowed bg-slate-800 text-slate-500'}`}>
        <FaHandshake />معامله
      </button>

      <button type="button" onClick={onEndTurn} disabled={phase !== 'awaitEndTurn' || hasPending || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${phase === 'awaitEndTurn' && !hasPending && !actionDisabled ? 'bg-emerald-400 text-slate-950 active:scale-[0.99]' : 'cursor-not-allowed bg-slate-800 text-slate-500'}`}>
        اتمام نوبت
      </button>

      <button type="button" onClick={onNewGame} className="flex w-full items-center justify-center gap-2 rounded-[22px] border border-slate-700 bg-[linear-gradient(180deg,#162235_0%,#0b1422_100%)] px-4 py-4 text-sm font-black text-white transition active:scale-[0.99]">
        <FaRotateRight />بازی جدید
      </button>
    </div>
  );
}
