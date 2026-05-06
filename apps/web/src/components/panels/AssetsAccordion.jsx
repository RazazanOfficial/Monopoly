import { useMemo, useState } from 'react';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa6';
import { formatMoney } from '../constants.jsx';

export default function AssetsAccordion({ players, getAssetsForPlayer, onBuild, activePlayerId }) {
  const [openIds, setOpenIds] = useState([]);
  const visiblePlayerIds = useMemo(() => new Set(players.map((player) => player.playerId)), [players]);
  const visibleOpenIds = useMemo(() => openIds.filter((playerId) => visiblePlayerIds.has(playerId)), [openIds, visiblePlayerIds]);

  const toggleOpen = (playerId) => {
    setOpenIds((current) => {
      const normalized = current.filter((id) => visiblePlayerIds.has(id));
      return normalized.includes(playerId) ? normalized.filter((id) => id !== playerId) : [...normalized, playerId];
    });
  };

  return (
    <div className="space-y-3" dir="rtl">
      {players.map((player) => {
        const assets = getAssetsForPlayer(player.playerId);
        const isOpen = visibleOpenIds.includes(player.playerId);
        return (
          <div key={player.playerId} className="overflow-hidden rounded-[24px] border border-[#d2b18d] bg-[linear-gradient(180deg,#fcf7ef_0%,#f0dfc7_100%)] shadow-[0_8px_22px_rgba(95,67,43,0.12)]">
            <button
              type="button"
              onClick={() => toggleOpen(player.playerId)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right"
              style={{ background: 'linear-gradient(140deg,#f6ead8 0%,#e8ccaa 100%)', color: '#5a3d2b' }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black">بازیکن {player.playerId}</div>
                <div className="mt-1 text-xs font-bold opacity-90">{assets.length} دارایی</div>
              </div>
              <div className="flex items-center gap-3">
                <div className={`text-sm font-black ${player.money >= 0 ? 'text-emerald-800' : 'text-rose-800'}`}>{formatMoney(player.money)}</div>
                {isOpen ? <FaChevronUp /> : <FaChevronDown />}
              </div>
            </button>
            {isOpen ? (
              <div className="space-y-3 bg-[linear-gradient(180deg,#fdf9f1_0%,#f3e5d2_100%)] p-3">
                {assets.length === 0 ? <div className="rounded-[20px] border border-dashed border-[#ceb08f] bg-white/45 p-4 text-sm text-[#8b6b51]">هنوز ملکی ثبت نشده است.</div> : assets.map((asset) => (
                  <div key={asset.tileIndex} className="rounded-[20px] border border-[#d6b795] bg-[linear-gradient(180deg,#fffdf8_0%,#f5eadb_100%)] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="whitespace-pre-line text-sm font-black text-[#5a3d2b]">{asset.name}</div>
                        <div className="mt-1 text-xs text-[#7e624c]">اجاره: {formatMoney(asset.currentRent)} • ساخت: {formatMoney(asset.houseCost)}</div>
                        <div className="mt-1 text-xs text-[#9a7b62]">{asset.hotel ? 'هتل ساخته شده' : `${asset.houses} خانه`}</div>
                      </div>
                      {asset.type === 'property' ? (
                        <button
                          type="button"
                          onClick={() => onBuild(asset.tileIndex, player.playerId)}
                          disabled={!asset.canBuild || player.playerId !== activePlayerId}
                          className={`rounded-2xl px-3 py-2 text-xs font-black transition ${asset.canBuild ? 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.98]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}
                        >
                          ساخت
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
