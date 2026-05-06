import { useEffect, useState } from 'react';
import { boardData, formatMoney } from '../constants.jsx';
import { getTokenTheme } from '../../game/tokens.js';
import { getReadableTokenTextColor, hexToRgba } from '../../utils/color.js';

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

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-slate-950/70 px-4" dir="rtl">
      <div className="w-[min(96vw,860px)] overflow-hidden rounded-[34px] border border-slate-700 bg-[linear-gradient(180deg,#101927_0%,#0b1320_100%)] shadow-[0_26px_80px_rgba(2,6,23,0.72)]">
        <div className={`border-b-4 px-5 py-4 ${tile.style?.stripe || 'bg-slate-700'} ${tile.style?.text || 'text-slate-900'} ${tile.style?.border || 'border-slate-900'}`}>
          <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start">
            <div>
              <div className="text-xs font-black opacity-80">مزایده عمومی</div>
              <div className="mt-1 whitespace-pre-line text-[28px] leading-none font-black">{tile.name}</div>
              <div className="mt-2 text-sm font-bold opacity-85">شروع از {formatMoney(pendingAuction.openingBid)} • هر پیشنهاد تازه، تایمر را دوباره روی {Math.round((pendingAuction.durationMs || 12000) / 1000)} ثانیه می‌گذارد.</div>
            </div>
            <div className="rounded-[22px] border border-black/15 bg-white/70 px-4 py-3 text-center text-slate-950">
              <div className="text-[11px] font-black opacity-70">زمان باقی‌مانده</div>
              <div className="mt-1 text-[28px] font-black leading-none">{secondsLeft}</div>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-[22px] border border-slate-700 bg-slate-900/80 p-4 text-sm leading-7 text-slate-200">
            <div>کمترین پیشنهاد فعلی: <span className="font-black text-amber-300">{formatMoney(minimumBid)}</span></div>
            <div>پیشنهاد برتر: {pendingAuction.highestBidderId ? <span className="font-black text-emerald-300">بازیکن {pendingAuction.highestBidderId} با {formatMoney(pendingAuction.currentBid)}</span> : <span className="font-black text-white">هنوز پیشنهادی ثبت نشده است</span>}</div>
            <div className="mt-1 text-xs text-slate-400">هر بازیکن می‌تواند پیشنهاد جدید بدهد یا عقب‌نشینی کند. پیشنهاد پایین‌تر از قیمت فعلی پذیرفته نمی‌شود.</div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {eligiblePlayers.map((player) => {
              const withdrawn = pendingAuction.withdrawnPlayerIds?.includes(player.playerId);
              const isLeader = pendingAuction.highestBidderId === player.playerId;
              const theme = player.theme || getTokenTheme(player.tokenId);
              const readable = getReadableTokenTextColor(theme);
              const suggested = bidInputs[player.playerId] ?? String(minimumBid);
              const numericBid = Number(suggested) || 0;
              const insufficient = numericBid > player.money || player.money < minimumBid;

              return (
                <div key={player.playerId} className="rounded-[24px] border p-4 shadow-[0_12px_34px_rgba(2,6,23,0.3)]" style={{ background: `linear-gradient(145deg, ${theme.strong} 0%, ${theme.bg} 58%, ${theme.accent} 100%)`, borderColor: hexToRgba(theme.bg, 0.95), color: readable }}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-black">بازیکن {player.playerId}</div>
                      <div className="mt-1 text-xs font-bold opacity-85">موجودی: {formatMoney(player.money)}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-black">
                      {isLeader ? <span className="rounded-full bg-black/25 px-2.5 py-1">پیشتاز</span> : null}
                      {withdrawn ? <span className="rounded-full bg-black/25 px-2.5 py-1">عقب‌نشینی کرده</span> : null}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                    <input
                      value={suggested}
                      onChange={(event) => setBidInputs((current) => ({ ...current, [player.playerId]: event.target.value.replace(/[^\d]/g, '') }))}
                      disabled={withdrawn || player.bankrupt}
                      className="w-full rounded-2xl border border-black/15 bg-white/80 px-4 py-3 text-sm font-black text-slate-950 outline-none disabled:cursor-not-allowed disabled:bg-white/40"
                      placeholder={String(minimumBid)}
                    />
                    <button
                      type="button"
                      onClick={() => onBid(player.playerId, Number(suggested) || 0)}
                      disabled={withdrawn || insufficient || player.bankrupt}
                      className={`rounded-2xl px-4 py-3 text-sm font-black transition ${withdrawn || insufficient || player.bankrupt ? 'cursor-not-allowed bg-white/45 text-slate-700/60' : 'bg-slate-950 text-white active:scale-[0.985]'}`}
                    >
                      ثبت پیشنهاد
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="text-xs font-bold opacity-85">{withdrawn ? 'دیگر در این مزایده شرکت نمی‌کند.' : insufficient ? 'برای این قیمت پول کافی ندارد.' : `پیشنهاد بعدی از ${formatMoney(minimumBid)} به بالا`}</div>
                    <button
                      type="button"
                      onClick={() => onWithdraw(player.playerId)}
                      disabled={withdrawn || player.bankrupt}
                      className={`rounded-2xl border px-3 py-2 text-xs font-black transition ${withdrawn || player.bankrupt ? 'cursor-not-allowed border-black/10 bg-white/35 text-slate-700/60' : 'border-black/15 bg-white/70 text-slate-950 active:scale-[0.985]'}`}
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
