import { useEffect, useState } from 'react';
import { FaCoins, FaMinus, FaPlus, FaTrophy } from 'react-icons/fa6';
import { boardData, formatMoney } from '../constants.jsx';
import TimerStatusBox from '../ui/TimerStatusBox.jsx';

export default function AuctionModal({ pendingAuction, players, nowMs, onBid, onWithdraw }) {
  const [bidInputs, setBidInputs] = useState({});

  const withdrawnKey = (pendingAuction?.withdrawnPlayerIds || []).join('|');

  useEffect(() => {
    if (!pendingAuction) return undefined;
    const syncId = window.setTimeout(() => {
      const nextMinimum = (pendingAuction.highestBidderId ? pendingAuction.currentBid + 1 : pendingAuction.openingBid) || 1;
      setBidInputs((current) => {
        const next = { ...current };
        players.forEach((player) => {
          if (player.bankrupt) return;
          if (pendingAuction.withdrawnPlayerIds?.includes(player.playerId)) {
            next[player.playerId] = '';
            return;
          }
          const currentValue = Number(next[player.playerId] || 0);
          if (!currentValue || currentValue <= pendingAuction.currentBid) next[player.playerId] = String(nextMinimum);
        });
        return next;
      });
    }, 0);
    return () => window.clearTimeout(syncId);
  }, [pendingAuction, players, withdrawnKey]);

  if (!pendingAuction) return null;
  const tile = boardData[pendingAuction.tileIndex];
  const remainingMs = Math.max(0, pendingAuction.endsAt - nowMs);
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const minimumBid = pendingAuction.highestBidderId ? pendingAuction.currentBid + 1 : pendingAuction.openingBid;
  const eligiblePlayers = players.filter((player) => pendingAuction.eligiblePlayerIds.includes(player.playerId));
  const isAwarding = pendingAuction.auctionStatus === 'awarding' && pendingAuction.awardedWinnerId;
  const durationMs = pendingAuction.durationMs || 25000;
  const progress = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));
  const isTimeWarning = !isAwarding && secondsLeft > 0 && secondsLeft <= 5;
  const incrementSteps = [1, 20, 50, 100];

  const setBidValue = (playerId, nextValue) => {
    setBidInputs((current) => ({ ...current, [playerId]: String(Math.max(0, Number(nextValue) || 0)) }));
  };

  const nudgeBid = (playerId, delta) => {
    setBidInputs((current) => {
      const currentValue = Number(current[playerId] || minimumBid) || minimumBid;
      return { ...current, [playerId]: String(Math.max(minimumBid, currentValue + delta)) };
    });
  };

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-[#5a3d2b]/35 px-4" dir="rtl">
      <div className={`relative w-[min(96vw,900px)] overflow-hidden rounded-[34px] border border-[#c59b74] bg-[linear-gradient(180deg,#fbf4ea_0%,#f0ddc5_100%)] shadow-[0_26px_70px_rgba(95,67,43,0.24)] ${isAwarding ? 'auction-awarding-glow' : ''}`}>
        {isAwarding ? (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(235,196,104,0.22),transparent_38%)]">
            <div className="animate-auction-win rounded-[34px] border border-[#d5b267] bg-[linear-gradient(180deg,#fff8dd_0%,#f1d899_100%)] px-8 py-6 text-center text-[#6b4d1f] shadow-[0_22px_60px_rgba(129,88,28,0.22)]">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white/55 text-3xl"><FaTrophy /></div>
              <div className="mt-3 text-2xl font-black">بازیکن {pendingAuction.awardedWinnerId} برنده مزایده شد!</div>
              <div className="mt-2 text-sm font-bold">خرید با {formatMoney(pendingAuction.awardedAmount || pendingAuction.currentBid)} ثبت می‌شود...</div>
            </div>
          </div>
        ) : null}

        <div className="border-b border-[#d7b895] bg-[linear-gradient(180deg,#fff8ef_0%,#efd9bd_100%)] px-5 py-4 text-[#5a3d2b]">
          <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d8b58f] bg-white/55 px-3 py-1 text-[11px] font-black text-[#8a6648]">
                <FaCoins /> مزایده عمومی
              </div>
              <div className="mt-3 whitespace-pre-line text-[28px] leading-none font-black text-[#4f3524]">{tile.name}</div>
              <div className="mt-2 text-sm font-bold text-[#7d5e45]">قیمت شروع {formatMoney(pendingAuction.openingBid)} است. هر پیشنهاد معتبر، تایمر را روی {Math.round((pendingAuction.durationMs || 25000) / 1000)} ثانیه برمی‌گرداند.</div>
            </div>
            <TimerStatusBox
              label={isAwarding ? 'ثبت نتیجه' : 'زمان باقی‌مانده'}
              secondsLeft={secondsLeft}
              progress={isAwarding ? null : progress}
              isUrgent={isTimeWarning}
              compact
              className="w-[190px] max-md:w-full"
            />
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-[22px] border border-[#d3b08a] bg-[linear-gradient(180deg,#fffaf3_0%,#f4e5d2_100%)] p-4 text-sm leading-7 text-[#6b503a]">
            <div>کمترین پیشنهاد فعلی: <span className="font-black text-[#9d6b2f]">{formatMoney(minimumBid)}</span></div>
            <div>پیشنهاد برتر: {pendingAuction.highestBidderId ? <span className="font-black text-emerald-800">بازیکن {pendingAuction.highestBidderId} با {formatMoney(pendingAuction.currentBid)}</span> : <span className="font-black text-[#5a3d2b]">هنوز پیشنهادی ثبت نشده است</span>}</div>
            <div className="mt-1 text-xs text-[#8b6b51]">پیشتاز تا وقتی نفر دیگری پیشنهاد بالاتر ندهد، نمی‌تواند پیشنهاد تازه بدهد یا عقب‌نشینی کند.</div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {eligiblePlayers.map((player) => {
              const withdrawn = pendingAuction.withdrawnPlayerIds?.includes(player.playerId);
              const isLeader = pendingAuction.highestBidderId === player.playerId;
              const suggested = bidInputs[player.playerId] ?? String(minimumBid);
              const numericBid = Number(suggested) || 0;
              const insufficient = numericBid > player.money || player.money < minimumBid;
              const isDisabled = withdrawn || isLeader || isAwarding || player.bankrupt;
              const cardClass = withdrawn
                ? 'border-[#d9b0a8] bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.72),transparent_36%),linear-gradient(145deg,#fff4ef_0%,#ecd4cc_100%)] opacity-80'
                : isLeader
                  ? 'border-[#c4d9aa] bg-[radial-gradient(circle_at_top_left,rgba(232,245,219,0.95),transparent_42%),linear-gradient(145deg,#fbf8ee_0%,#e4efd8_100%)] shadow-[0_0_0_4px_rgba(191,215,174,0.22),0_12px_28px_rgba(95,67,43,0.14)]'
                  : 'border-[#d2b08d] bg-[linear-gradient(145deg,#fcf6ed_0%,#f1dfc6_100%)]';
              return (
                <div key={player.playerId} className={`rounded-[24px] border p-4 shadow-[0_12px_28px_rgba(95,67,43,0.14)] transition ${cardClass}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-black text-[#5a3d2b]">بازیکن {player.playerId}</div>
                      <div className="mt-1 text-xs font-bold text-[#8b6b51]">موجودی: {formatMoney(player.money)}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-black">
                      {isLeader ? <span className="rounded-full bg-[#d9e9cf] px-2.5 py-1 text-[#365235]">پیشتاز</span> : null}
                      {withdrawn ? <span className="rounded-full bg-[#f0ddd5] px-2.5 py-1 text-[#70423b]">عقب‌نشینی کرده</span> : null}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                    <input
                      value={suggested}
                      onChange={(event) => setBidValue(player.playerId, event.target.value.replace(/[^\d]/g, ''))}
                      disabled={isDisabled}
                      className="w-full rounded-2xl border border-[#d3b08a] bg-white/80 px-4 py-3 text-sm font-black text-[#5a3d2b] outline-none disabled:cursor-not-allowed disabled:bg-white/40"
                      placeholder={String(minimumBid)}
                    />
                    <button
                      type="button"
                      onClick={() => onBid(player.playerId, Number(suggested) || 0)}
                      disabled={isDisabled || insufficient}
                      className={`rounded-2xl px-4 py-3 text-sm font-black transition ${isDisabled || insufficient ? 'cursor-not-allowed bg-white/45 text-[#8b6b51]/70' : 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.985]'}`}
                    >
                      ثبت پیشنهاد
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {incrementSteps.map((step) => (
                      <button key={`plus-${step}`} type="button" onClick={() => nudgeBid(player.playerId, step)} disabled={isDisabled} className="rounded-xl border border-[#d0ae8a] bg-white/48 px-2 py-1.5 text-[11px] font-black text-[#5a3d2b] disabled:cursor-not-allowed disabled:opacity-45"><FaPlus className="inline" />{step}</button>
                    ))}
                    {incrementSteps.map((step) => (
                      <button key={`minus-${step}`} type="button" onClick={() => nudgeBid(player.playerId, -step)} disabled={isDisabled} className="rounded-xl border border-[#d0ae8a] bg-white/36 px-2 py-1.5 text-[11px] font-black text-[#70423b] disabled:cursor-not-allowed disabled:opacity-45"><FaMinus className="inline" />{step}</button>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="text-xs font-bold text-[#8b6b51]">{isLeader ? 'فعلاً پیشتاز است؛ باید منتظر پیشنهاد دیگران بماند.' : withdrawn ? 'دیگر در این مزایده شرکت نمی‌کند.' : insufficient ? 'برای این قیمت پول کافی ندارد.' : `پیشنهاد بعدی از ${formatMoney(minimumBid)} به بالا`}</div>
                    <button
                      type="button"
                      onClick={() => onWithdraw(player.playerId)}
                      disabled={isDisabled}
                      className={`rounded-2xl border px-3 py-2 text-xs font-black transition ${isDisabled ? 'cursor-not-allowed border-black/10 bg-white/35 text-[#8b6b51]/70' : 'border-[#d0ae8a] bg-[linear-gradient(180deg,#f3dfd8_0%,#e8c3bc_100%)] text-[#70423b] active:scale-[0.985]'}`}
                    >
                      عقب‌نشینی
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
