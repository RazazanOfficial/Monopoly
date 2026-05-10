import { FaHandshake, FaPause, FaRotateRight } from 'react-icons/fa6';
import { PAUSE_RULES } from '../../game/rules.js';

const requiredVotes = (playerCount) => Math.max(1, Math.ceil((playerCount * PAUSE_RULES.voteThresholdPercent) / 100));

export default function ControlsPanel({ controlsMessage, canTrade, actionDisabled, hasPending, phase, onTradeOpen, onEndTurn, onNewGame, playerCount = 4, pauseRequestsRemaining = PAUSE_RULES.requestsPerPlayer, isGamePaused = false }) {
  const canEndTurn = phase === 'awaitEndTurn' && !hasPending && !actionDisabled;
  const pauseVotesNeeded = requiredVotes(playerCount);

  return (
    <div className="space-y-3" dir="rtl">
      <section className="overflow-hidden rounded-[24px] border border-[#d1af8c] bg-[linear-gradient(180deg,#fbf6ee_0%,#f0e0ca_100%)] text-[#6b503a] shadow-[0_10px_24px_rgba(95,67,43,0.1)]">
        <div className="flex items-center justify-between gap-3 border-b border-[#d8b895] bg-white/30 px-4 py-3">
          <div>
            <div className="text-sm font-black text-[#5a3d2b]">کنترل بازی</div>
            <div className="mt-1 text-[11px] font-bold text-[#8b6b51]">اکشن‌های امن و مجاز همین لحظه</div>
          </div>
          <span className="rounded-full bg-black/80 px-3 py-1 text-[11px] font-black text-slate-200">زنده</span>
        </div>

        <div className="space-y-3 p-4">
          <div className="rounded-2xl border border-[#d8b895] bg-[#fff8ed]/60 px-3 py-2 text-xs font-bold leading-6 text-[#806148]">
            {controlsMessage}
          </div>

          <div className="grid gap-2">
            <button type="button" onClick={onTradeOpen} disabled={!canTrade || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${canTrade && !actionDisabled ? 'bg-[linear-gradient(180deg,#dbeaf1_0%,#c4dbe6_100%)] text-[#49606d] active:scale-[0.99]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}>
              <FaHandshake />معامله
            </button>

            <button type="button" onClick={onEndTurn} disabled={!canEndTurn} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${canEndTurn ? 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.99]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}>
              اتمام نوبت
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-[24px] border border-[#d1af8c] bg-[linear-gradient(180deg,#f8efe5_0%,#ead7c1_100%)] p-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-black text-[#5a3d2b]"><FaPause />توقف بازی</div>
            <div className="mt-1 text-[11px] font-bold leading-5 text-[#8b6b51]">
              برای تصویب توقف بازی باید حداقل {pauseVotesNeeded} رای مثبت داده شود.
              <br />
              تعداد سهم باقی‌مانده: {pauseRequestsRemaining}
            </div>
          </div>
          <span className="rounded-full bg-[#e8dccb] px-2 py-1 text-[10px] font-black text-[#8b6b51]">آنلاین بعداً</span>
        </div>
        <button type="button" disabled className="mt-3 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-[18px] bg-[#e8dccb] px-3 py-3 text-xs font-black text-[#a08873]">
          {isGamePaused ? 'درخواست ادامه بازی' : 'درخواست توقف بازی'}
        </button>
      </section>

      <section className="rounded-[20px] border border-dashed border-[#c9a47f] bg-white/25 p-3">
        <div className="mb-2 text-[11px] font-black text-[#8b6b51]">ابزار توسعه — بعداً راحت حذف/مخفی شود</div>
        <button type="button" onClick={onNewGame} className="flex w-full items-center justify-center gap-2 rounded-[18px] border border-[#d1af8c] bg-[linear-gradient(180deg,#f3dfd8_0%,#e8c3bc_100%)] px-4 py-3 text-xs font-black text-[#70423b] transition active:scale-[0.99]">
          <FaRotateRight />بازی جدید Dev
        </button>
      </section>
    </div>
  );
}
