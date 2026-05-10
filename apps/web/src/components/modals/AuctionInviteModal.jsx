import { FaBan, FaCheck, FaHandshake } from 'react-icons/fa6';
import { boardData, formatMoney } from '../constants.jsx';
import TimerStatusBox from '../ui/TimerStatusBox.jsx';

export default function AuctionInviteModal({ pendingInvite, players, nowMs, onJoin, onDecline }) {
  if (!pendingInvite) return null;
  const tile = boardData[pendingInvite.tileIndex];
  const remainingMs = Math.max(0, pendingInvite.endsAt - nowMs);
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const durationMs = pendingInvite.durationMs || 15000;
  const progress = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));
  const isTimeWarning = secondsLeft > 0 && secondsLeft <= 5;
  const candidates = players.filter((player) => pendingInvite.candidatePlayerIds.includes(player.playerId));
  const joined = new Set(pendingInvite.joinedPlayerIds || []);
  const declined = new Set(pendingInvite.declinedPlayerIds || []);
  const decidedCount = joined.size + declined.size;

  return (
    <div className="fixed inset-0 z-[2290] flex items-center justify-center bg-[#5a3d2b]/35 px-4" dir="rtl">
      <div className="w-[min(96vw,820px)] overflow-hidden rounded-[34px] border border-[#c59b74] bg-[linear-gradient(180deg,#fbf4ea_0%,#f0ddc5_100%)] shadow-[0_26px_70px_rgba(95,67,43,0.24)]">
        <div className="border-b border-[#d7b895] bg-[linear-gradient(180deg,#fff8ef_0%,#efd9bd_100%)] px-5 py-4 text-[#5a3d2b]">
          <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d8b58f] bg-white/55 px-3 py-1 text-[11px] font-black text-[#8a6648]">
                <FaHandshake /> دعوت به مزایده
              </div>
              <div className="mt-3 whitespace-pre-line text-[28px] leading-none font-black text-[#4f3524]">{tile.name}</div>
              <div className="mt-2 text-sm font-bold text-[#7d5e45]">قیمت شروع {formatMoney(pendingInvite.openingBid)} است. هر بازیکن تا پایان تایمر وضعیت خودش را مشخص می‌کند.</div>
            </div>
            <TimerStatusBox
              label="زمان تصمیم"
              secondsLeft={secondsLeft}
              progress={progress}
              metaText={`${decidedCount}/${candidates.length}`}
              isUrgent={isTimeWarning}
              compact
              className="w-[190px] max-md:w-full"
            />
          </div>
        </div>

        <div className="grid gap-3 p-5 md:grid-cols-2">
          {candidates.map((player) => {
            const hasJoined = joined.has(player.playerId);
            const hasDeclined = declined.has(player.playerId);
            const decided = hasJoined || hasDeclined;
            return (
              <div key={player.playerId} className={`rounded-[24px] border p-4 shadow-[0_12px_28px_rgba(95,67,43,0.12)] ${hasJoined ? 'border-[#b4cf9a] bg-[linear-gradient(145deg,#f5fbef_0%,#dceccc_100%)]' : hasDeclined ? 'border-[#d9b0a8] bg-[linear-gradient(145deg,#fff7f3_0%,#efd6ce_100%)]' : 'border-[#d2b08d] bg-[linear-gradient(145deg,#fcf6ed_0%,#f1dfc6_100%)]'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-black text-[#5a3d2b]">بازیکن {player.playerId}</div>
                    <div className="mt-1 text-xs font-bold text-[#8b6b51]">موجودی: {formatMoney(player.money)}</div>
                  </div>
                  {hasJoined ? <span className="rounded-full bg-[#d9e9cf] px-2.5 py-1 text-[11px] font-black text-[#365235]">شرکت می‌کند</span> : null}
                  {hasDeclined ? <span className="rounded-full bg-[#f0ddd5] px-2.5 py-1 text-[11px] font-black text-[#70423b]">شرکت نمی‌کند</span> : null}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => onJoin(player.playerId)} disabled={decided} className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition ${decided ? 'cursor-not-allowed border-[#d9c7b2] bg-white/35 text-[#9a8068]' : 'border-[#b8cf9d] bg-[linear-gradient(180deg,#e8f4df_0%,#cfe5bf_100%)] text-[#365235] active:scale-[0.985]'}`}>
                    <FaCheck /> شرکت می‌کنم
                  </button>
                  <button type="button" onClick={() => onDecline(player.playerId)} disabled={decided} className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition ${decided ? 'cursor-not-allowed border-[#d9c7b2] bg-white/35 text-[#9a8068]' : 'border-[#dfb5ad] bg-[linear-gradient(180deg,#f7e7e2_0%,#ebc9c1_100%)] text-[#70423b] active:scale-[0.985]'}`}>
                    <FaBan /> نمی‌خواهم
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
