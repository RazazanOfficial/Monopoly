import { useEffect, useMemo, useState } from 'react';
import { FaHandshake, FaXmark } from 'react-icons/fa6';
import { formatMoney } from '../constants.jsx';

export default function TradeModal({ isOpen, activePlayer, players, getAssetsForPlayer, onClose, onConfirm }) {
  const targets = useMemo(() => players.filter((player) => player.playerId !== activePlayer.playerId && !player.bankrupt), [players, activePlayer.playerId]);
  const [targetPlayerId, setTargetPlayerId] = useState(targets[0]?.playerId ?? null);
  const [offerCash, setOfferCash] = useState('');
  const [requestCash, setRequestCash] = useState('');
  const [offerPropertyIds, setOfferPropertyIds] = useState([]);
  const [requestPropertyIds, setRequestPropertyIds] = useState([]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const resetId = window.setTimeout(() => {
      setTargetPlayerId(targets[0]?.playerId ?? null);
      setOfferCash('');
      setRequestCash('');
      setOfferPropertyIds([]);
      setRequestPropertyIds([]);
    }, 0);
    return () => window.clearTimeout(resetId);
  }, [isOpen, targets]);

  if (!isOpen) return null;

  const targetPlayer = players.find((player) => player.playerId === Number(targetPlayerId));
  const myAssets = getAssetsForPlayer(activePlayer.playerId);
  const targetAssets = targetPlayer ? getAssetsForPlayer(targetPlayer.playerId) : [];
  const toggleSelection = (setter, value) => setter((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));

  const confirmTrade = () => {
    if (!targetPlayer) return;
    onConfirm({
      targetPlayerId: targetPlayer.playerId,
      offerCash: Number(offerCash) || 0,
      requestCash: Number(requestCash) || 0,
      offerPropertyIds,
      requestPropertyIds,
    });
  };

  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-slate-950/60 px-4" dir="rtl" onClick={onClose}>
      <div className="w-[min(94vw,760px)] rounded-[32px] border border-white/12 bg-slate-950/94 p-5 shadow-[0_24px_70px_rgba(2,6,23,0.66)] backdrop-blur-xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-black text-white">معامله</div>
            <div className="mt-1 text-xs text-white/55">فقط بازیکنِ در نوبت می‌تواند با یک بازیکن دیگر معامله کند.</div>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/5 text-white/80"><FaXmark /></button>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[220px_1fr]">
          <div className="space-y-3 rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
            <label className="block text-xs font-black text-white/70">طرف معامله</label>
            <select value={targetPlayerId ?? ''} onChange={(event) => setTargetPlayerId(Number(event.target.value))} className="w-full rounded-2xl border border-white/10 bg-slate-900 px-3 py-3 text-sm text-white outline-none">
              {targets.map((player) => <option key={player.playerId} value={player.playerId}>بازیکن {player.playerId}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-white/70">پولِ پیشنهادی
                <input value={offerCash} onChange={(event) => setOfferCash(event.target.value.replace(/[^\d]/g, ''))} className="mt-1 w-full rounded-2xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none" placeholder="0" />
              </label>
              <label className="text-xs text-white/70">پولِ درخواستی
                <input value={requestCash} onChange={(event) => setRequestCash(event.target.value.replace(/[^\d]/g, ''))} className="mt-1 w-full rounded-2xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none" placeholder="0" />
              </label>
            </div>
            <button type="button" onClick={confirmTrade} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950 active:scale-[0.99]">
              <FaHandshake />ثبت معامله
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
              <div className="text-sm font-black text-white">دارایی‌های بازیکن {activePlayer.playerId}</div>
              <div className="mt-3 space-y-2 max-h-[42vh] overflow-auto pr-1 no-scrollbar">
                {myAssets.length === 0 ? <div className="rounded-2xl border border-dashed border-white/15 p-3 text-xs text-white/55">ملکی برای معامله ندارد.</div> : myAssets.map((asset) => (
                  <label key={asset.tileIndex} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white">
                    <input type="checkbox" checked={offerPropertyIds.includes(asset.tileIndex)} onChange={() => toggleSelection(setOfferPropertyIds, asset.tileIndex)} className="mt-1" />
                    <div className="min-w-0 flex-1">
                      <div className="font-black whitespace-pre-line">{asset.name}</div>
                      <div className="mt-1 text-xs text-white/55">اجاره {formatMoney(asset.currentRent)}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
              <div className="text-sm font-black text-white">دارایی‌های بازیکن {targetPlayer?.playerId ?? '-'}</div>
              <div className="mt-3 space-y-2 max-h-[42vh] overflow-auto pr-1 no-scrollbar">
                {!targetPlayer || targetAssets.length === 0 ? <div className="rounded-2xl border border-dashed border-white/15 p-3 text-xs text-white/55">دارایی قابل معامله‌ای ندارد.</div> : targetAssets.map((asset) => (
                  <label key={asset.tileIndex} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white">
                    <input type="checkbox" checked={requestPropertyIds.includes(asset.tileIndex)} onChange={() => toggleSelection(setRequestPropertyIds, asset.tileIndex)} className="mt-1" />
                    <div className="min-w-0 flex-1">
                      <div className="font-black whitespace-pre-line">{asset.name}</div>
                      <div className="mt-1 text-xs text-white/55">اجاره {formatMoney(asset.currentRent)}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
