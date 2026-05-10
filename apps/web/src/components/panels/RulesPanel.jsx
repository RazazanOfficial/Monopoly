import { FaClock, FaPause } from 'react-icons/fa6';
import { GAME_TIMERS_MS, PAUSE_RULES } from '../../game/rules.js';

const seconds = (ms) => Math.round(ms / 1000);
const minutes = (ms) => Math.round(ms / 60000);
const requiredVotes = (playerCount) => Math.max(1, Math.ceil((playerCount * PAUSE_RULES.voteThresholdPercent) / 100));

const timingRules = [
  { key: 'rollDice', title: 'پرتاب تاس', detail: 'اگر بازیکن تاس نیندازد، سیستم خودکار تاس می‌اندازد.', valueMs: GAME_TIMERS_MS.rollDice },
  { key: 'endTurn', title: 'پایان نوبت', detail: 'اگر بازیکن بعد از اکشن‌های نوبت دکمه پایان نوبت را نزند، سیستم نوبت را رد می‌کند.', valueMs: GAME_TIMERS_MS.endTurn },
  { key: 'buyPrompt', title: 'خرید خیابان', detail: 'پایان زمان یعنی رد خودکار فرصت خرید.', valueMs: GAME_TIMERS_MS.buyPrompt },
  { key: 'auctionInvite', title: 'دعوت مزایده', detail: 'بازیکن‌ها باید شرکت یا عدم شرکت خود را مشخص کنند.', valueMs: GAME_TIMERS_MS.auctionInvite },
  { key: 'auctionBid', title: 'پیشنهاد در مزایده', detail: 'هر پیشنهاد معتبر تایمر مزایده را دوباره روی این زمان می‌برد.', valueMs: GAME_TIMERS_MS.auctionBid },
  { key: 'tradeResponse', title: 'پاسخ معامله', detail: 'بعداً در نسخه Socket.IO برای قبول یا رد درخواست معامله استفاده می‌شود.', valueMs: GAME_TIMERS_MS.tradeResponse },
  { key: 'tradeReview', title: 'بررسی پیشنهاد معامله', detail: 'بعداً برای فکر کردن روی پیشنهاد داخل جلسه معامله استفاده می‌شود.', valueMs: GAME_TIMERS_MS.tradeReview },
  { key: 'cardRevealAutoClose', title: 'بسته‌شدن کارت شانس/صندوق', detail: 'بعد از باز شدن کارت، ۵ ثانیه برای خواندن نمایش داده می‌شود و سپس خودکار بسته می‌شود.', valueMs: GAME_TIMERS_MS.cardRevealAutoClose },
];

export default function RulesPanel({ playerCount = 4, pauseRequestsRemaining = PAUSE_RULES.requestsPerPlayer }) {
  const votesNeeded = requiredVotes(playerCount);

  return (
    <div className="space-y-3" dir="rtl">
      <section className="overflow-hidden rounded-[24px] border border-[#d1af8c] bg-[linear-gradient(180deg,#fbf6ee_0%,#f0e0ca_100%)] text-[#6b503a] shadow-[0_10px_24px_rgba(95,67,43,0.1)]">
        <div className="flex items-center justify-between gap-3 border-b border-[#d8b895] bg-white/30 px-4 py-3">
          <div>
            <div className="text-sm font-black text-[#5a3d2b]">قوانین زمانی</div>
            <div className="mt-1 text-[11px] font-bold text-[#8b6b51]">همه زمان‌ها بر اساس ثانیه نوشته شده‌اند.</div>
          </div>
          <span className="rounded-full bg-black/80 px-3 py-1 text-[11px] font-black text-slate-200">زمان</span>
        </div>

        <div className="space-y-2 p-4">
          {timingRules.map((rule) => (
            <div key={rule.key} className="rounded-[20px] border border-[#ddc3a7] bg-white/38 px-3 py-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-black text-[#5a3d2b]"><FaClock />{rule.title}</div>
                  <div className="mt-1 text-[11px] font-bold leading-5 text-[#8b6b51]">{rule.detail}</div>
                </div>
                <span className="shrink-0 rounded-full bg-[#5a3d2b] px-3 py-1 text-[11px] font-black text-slate-100">{seconds(rule.valueMs)} ثانیه</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-[24px] border border-[#d1af8c] bg-[linear-gradient(180deg,#f8efe5_0%,#ead7c1_100%)] p-4">
        <div className="flex items-center gap-2 text-sm font-black text-[#5a3d2b]"><FaPause />توقف بازی</div>
        <div className="mt-2 text-xs font-bold leading-6 text-[#806148]">
          برای تصویب توقف بازی باید حداقل {votesNeeded} رای مثبت داده شود.
          <br />
          برای ادامه بازی هم همین حداقل رای مثبت لازم است.
          <br />
          تعداد سهم باقی‌مانده: {pauseRequestsRemaining}
          <br />
          اگر درخواست توقف رد شود، ارسال درخواست بعدی به مدت {minutes(PAUSE_RULES.rejectedRequestCooldownMs)} دقیقه بسته می‌شود.
        </div>
      </section>
    </div>
  );
}
