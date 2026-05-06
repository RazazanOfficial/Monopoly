import { FaHandshake, FaRotateRight } from 'react-icons/fa6';
import MoneyText from '../ui/MoneyText.jsx';

export default function ControlsPanel({ activePlayer, diceValues, controlsMessage, canTrade, actionDisabled, hasPending, phase, onTradeOpen, onEndTurn, onNewGame }) {
  return (
    <div className="space-y-3" dir="rtl">
      <div className="rounded-[22px] border border-[#d1af8c] bg-[linear-gradient(180deg,#fbf6ee_0%,#f0e0ca_100%)] p-4 text-sm leading-7 text-[#6b503a]">
        <div>بازیکن فعلی: <span className="font-black text-[#5a3d2b]">{activePlayer.playerId}</span></div>
        <div>پول: <MoneyText amount={activePlayer.money} /></div>
        <div>عدد آخر: <span className="font-black text-[#5a3d2b]">{diceValues[0]} + {diceValues[1]}</span></div>
        <div className="mt-2 text-xs text-[#8b6b51]">{controlsMessage}</div>
      </div>

      <button type="button" onClick={onTradeOpen} disabled={!canTrade || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${canTrade && !actionDisabled ? 'bg-[linear-gradient(180deg,#dbeaf1_0%,#c4dbe6_100%)] text-[#49606d] active:scale-[0.99]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}>
        <FaHandshake />معامله
      </button>

      <button type="button" onClick={onEndTurn} disabled={phase !== 'awaitEndTurn' || hasPending || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${phase === 'awaitEndTurn' && !hasPending && !actionDisabled ? 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.99]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}>
        اتمام نوبت
      </button>

      <button type="button" onClick={onNewGame} className="flex w-full items-center justify-center gap-2 rounded-[22px] border border-[#d1af8c] bg-[linear-gradient(180deg,#f3dfd8_0%,#e8c3bc_100%)] px-4 py-4 text-sm font-black text-[#70423b] transition active:scale-[0.99]">
        <FaRotateRight />بازی جدید
      </button>
    </div>
  );
}
