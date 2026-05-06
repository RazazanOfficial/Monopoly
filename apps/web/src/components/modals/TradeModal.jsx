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
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-[#5a3d2b]/35 px-4" dir="rtl" onClick={onClose}>
      <div className="w-[min(94vw,760px)] rounded-[32px] border border-[#c79d76] bg-[linear-gradient(180deg,#fbf4ea_0%,#f0ddc4_100%)] p-5 shadow-[0_24px_60px_rgba(95,67,43,0.24)] backdrop-blur-xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-black text-[#5a3d2b]">معامله</div>
            <div className="mt-1 text-xs text-[#8b6b51]">فقط بازیکنِ در نوبت می‌تواند با یک بازیکن دیگر معامله کند.</div>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-2xl border border-[#d2b08e] bg-white/45 text-[#6b4c34]"><FaXmark /></button>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[220px_1fr]">
          <div className="space-y-3 rounded-[24px] border border-[#d4b390] bg-white/35 p-4">
            <label className="block text-xs font-black text-[#8b6b51]">طرف معامله</label>
            <select value={targetPlayerId ?? ''} onChange={(event) => setTargetPlayerId(Number(event.target.value))} className="w-full rounded-2xl border border-[#d1af8c] bg-white/70 px-3 py-3 text-sm text-[#5a3d2b] outline-none">
              {targets.map((player) => <option key={player.playerId} value={player.playerId}>بازیکن {player.playerId}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-[#8b6b51]">پولِ پیشنهادی
                <input value={offerCash} onChange={(event) => setOfferCash(event.target.value.replace(/[^\d]/g, ''))} className="mt-1 w-full rounded-2xl border border-[#d1af8c] bg-white/70 px-3 py-2 text-sm text-[#5a3d2b] outline-none" placeholder="0" />
              </label>
              <label className="text-xs text-[#8b6b51]">پولِ درخواستی
                <input value={requestCash} onChange={(event) => setRequestCash(event.target.value.replace(/[^\d]/g, ''))} className="mt-1 w-full rounded-2xl border border-[#d1af8c] bg-white/70 px-3 py-2 text-sm text-[#5a3d2b] outline-none" placeholder="0" />
              </label>
            </div>
            <button type="button" onClick={confirmTrade} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] px-4 py-3 text-sm font-black text-[#365235] active:scale-[0.99]">
              <FaHandshake />ثبت معامله
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[24px] border border-[#d4b390] bg-white/35 p-4">
              <div className="text-sm font-black text-[#5a3d2b]">دارایی‌های بازیکن {activePlayer.playerId}</div>
              <div className="mt-3 space-y-2 max-h-[42vh] overflow-auto pr-1 no-scrollbar">
                {myAssets.length === 0 ? <div className="rounded-2xl border border-dashed border-[#d0ae8a] p-3 text-xs text-[#8b6b51]">ملکی برای معامله ندارد.</div> : myAssets.map((asset) => (
                  <label key={asset.tileIndex} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#d4b390] bg-white/50 p-3 text-sm text-[#5a3d2b]">
                    <input type="checkbox" checked={offerPropertyIds.includes(asset.tileIndex)} onChange={() => toggleSelection(setOfferPropertyIds, asset.tileIndex)} className="mt-1" />
                    <div className="min-w-0 flex-1">
                      <div className="font-black whitespace-pre-line">{asset.name}</div>
                      <div className="mt-1 text-xs text-[#8b6b51]">اجاره {formatMoney(asset.currentRent)}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className="rounded-[24px] border border-[#d4b390] bg-white/35 p-4">
              <div className="text-sm font-black text-[#5a3d2b]">دارایی‌های بازیکن {targetPlayer?.playerId ?? '-'}</div>
              <div className="mt-3 space-y-2 max-h-[42vh] overflow-auto pr-1 no-scrollbar">
                {!targetPlayer || targetAssets.length === 0 ? <div className="rounded-2xl border border-dashed border-[#d0ae8a] p-3 text-xs text-[#8b6b51]">دارایی قابل معامله‌ای ندارد.</div> : targetAssets.map((asset) => (
                  <label key={asset.tileIndex} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#d4b390] bg-white/50 p-3 text-sm text-[#5a3d2b]">
                    <input type="checkbox" checked={requestPropertyIds.includes(asset.tileIndex)} onChange={() => toggleSelection(setRequestPropertyIds, asset.tileIndex)} className="mt-1" />
                    <div className="min-w-0 flex-1">
                      <div className="font-black whitespace-pre-line">{asset.name}</div>
                      <div className="mt-1 text-xs text-[#8b6b51]">اجاره {formatMoney(asset.currentRent)}</div>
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
