import { FaClock, FaHandshake, FaPause, FaRotateRight } from 'react-icons/fa6';
import { GAME_TIMERS_MS, PAUSE_RULES } from '../../game/rules.js';
import MoneyText from '../ui/MoneyText.jsx';

const seconds = (ms) => Math.round(ms / 1000);

const timerLabels = {
  rollDice: 'پرتاب تاس',
  endTurn: 'پایان نوبت',
};

const timingRules = [
  { key: 'roll', label: 'تاس', value: `${seconds(GAME_TIMERS_MS.rollDice)}ث` },
  { key: 'end', label: 'پایان نوبت', value: `${seconds(GAME_TIMERS_MS.endTurn)}ث` },
  { key: 'buy', label: 'خرید ملک', value: `${seconds(GAME_TIMERS_MS.buyPrompt)}ث` },
  { key: 'invite', label: 'دعوت مزایده', value: `${seconds(GAME_TIMERS_MS.auctionInvite)}ث` },
  { key: 'bid', label: 'پیشنهاد مزایده', value: `${seconds(GAME_TIMERS_MS.auctionBid)}ث` },
  { key: 'tradeAnswer', label: 'جواب معامله', value: `${seconds(GAME_TIMERS_MS.tradeResponse)}ث` },
  { key: 'tradeReview', label: 'داخل معامله', value: `${seconds(GAME_TIMERS_MS.tradeReview)}ث` },
];

export default function ControlsPanel({ activePlayer, diceValues, controlsMessage, canTrade, actionDisabled, hasPending, phase, onTradeOpen, onEndTurn, onNewGame, turnTimer }) {
  const canEndTurn = phase === 'awaitEndTurn' && !hasPending && !actionDisabled;
  const timerLabel = turnTimer ? timerLabels[turnTimer.type] || 'اکشن نوبت' : null;

  return (
    <div className="space-y-3" dir="rtl">
      <section className="overflow-hidden rounded-[24px] border border-[#d1af8c] bg-[linear-gradient(180deg,#fbf6ee_0%,#f0e0ca_100%)] text-[#6b503a] shadow-[0_10px_24px_rgba(95,67,43,0.1)]">
        <div className="flex items-center justify-between gap-3 border-b border-[#d8b895] bg-white/30 px-4 py-3">
          <div>
            <div className="text-sm font-black text-[#5a3d2b]">کنترل نوبت</div>
            <div className="mt-1 text-[11px] font-bold text-[#8b6b51]">اکشن‌های مجاز همین لحظه</div>
          </div>
          <span className="rounded-full bg-black/80 px-3 py-1 text-[11px] font-black text-slate-200">زنده</span>
        </div>

        <div className="space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2 text-xs font-bold text-[#7a5b43]">
            <div className="rounded-2xl border border-[#ddc3a7] bg-white/35 px-3 py-2">
              بازیکن <span className="font-black text-[#5a3d2b]">{activePlayer.playerId}</span>
            </div>
            <div className="rounded-2xl border border-[#ddc3a7] bg-white/35 px-3 py-2">
              پول <MoneyText amount={activePlayer.money} />
            </div>
            <div className="col-span-2 rounded-2xl border border-[#ddc3a7] bg-white/35 px-3 py-2">
              آخرین تاس <span className="font-black text-[#5a3d2b]">{diceValues[0]} + {diceValues[1]}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#d8b895] bg-[#fff8ed]/55 px-3 py-2 text-xs font-bold leading-6 text-[#806148]">
            {controlsMessage}
          </div>

          {turnTimer ? (
            <div className="rounded-[22px] border border-[#cda986] bg-[linear-gradient(180deg,#fff9ee_0%,#ecd7bd_100%)] p-3 shadow-inner">
              <div className="flex items-center justify-between gap-3 text-xs font-black text-[#5a3d2b]">
                <span className="inline-flex items-center gap-2"><FaClock />{timerLabel}</span>
                <span className="rounded-full bg-[#5a3d2b] px-3 py-1 text-slate-100">{turnTimer.secondsLeft}ث</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#dcc2a4]">
                <div className="h-full rounded-full bg-[linear-gradient(90deg,#b9d59d_0%,#dfb777_100%)] transition-all" style={{ width: `${turnTimer.progress}%` }} />
              </div>
              <div className="mt-2 text-[11px] font-bold text-[#8b6b51]">
                {turnTimer.type === 'rollDice' ? 'اگر تاس زده نشود، سیستم خودکار تاس می‌اندازد.' : 'اگر نوبت تمام نشود، سیستم خودکار نوبت را رد می‌کند.'}
              </div>
            </div>
          ) : (
            <div className="rounded-[20px] border border-dashed border-[#cfaf8f] bg-white/30 px-3 py-2 text-[11px] font-bold text-[#8b6b51]">
              تایمرهای خرید و مزایده داخل مودال همان اکشن نمایش داده می‌شوند.
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-2">
        <button type="button" onClick={onTradeOpen} disabled={!canTrade || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${canTrade && !actionDisabled ? 'bg-[linear-gradient(180deg,#dbeaf1_0%,#c4dbe6_100%)] text-[#49606d] active:scale-[0.99]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}>
          <FaHandshake />معامله
        </button>

        <button type="button" onClick={onEndTurn} disabled={!canEndTurn} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${canEndTurn ? 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.99]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}>
          اتمام نوبت
        </button>
      </div>

      <section className="rounded-[24px] border border-[#d1af8c] bg-white/35 p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-black text-[#5a3d2b]"><FaClock />قوانین زمان</div>
        <div className="flex flex-wrap gap-2">
          {timingRules.map((rule) => (
            <div key={rule.key} className="rounded-full border border-[#d4b390] bg-[#fff8ef]/70 px-3 py-1 text-[11px] font-black text-[#72543d]">
              {rule.label}: <span className="text-[#b84f3f]">{rule.value}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-[24px] border border-[#d1af8c] bg-[linear-gradient(180deg,#f8efe5_0%,#ead7c1_100%)] p-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-black text-[#5a3d2b]"><FaPause />مکث گروهی</div>
            <div className="mt-1 text-[11px] font-bold leading-5 text-[#8b6b51]">
              رأی {PAUSE_RULES.voteThresholdPercent}٪، سهمیه {PAUSE_RULES.requestsPerPlayer} بار برای هر بازیکن، کول‌داون رد شدن {seconds(PAUSE_RULES.rejectedRequestCooldownMs) / 60} دقیقه.
            </div>
          </div>
          <span className="rounded-full bg-[#e8dccb] px-2 py-1 text-[10px] font-black text-[#8b6b51]">آنلاین بعداً</span>
        </div>
        <button type="button" disabled className="mt-3 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-[18px] bg-[#e8dccb] px-3 py-3 text-xs font-black text-[#a08873]">
          درخواست مکث / ادامه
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
