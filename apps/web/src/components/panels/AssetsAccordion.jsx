import { useMemo, useState } from 'react';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa6';
import { formatMoney } from '../constants.jsx';
import { getReadableTokenTextColor } from '../../utils/color.js';
import { getTokenTheme } from '../../game/tokens.js';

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
        const theme = player.theme || getTokenTheme(player.tokenId);
        const textColor = getReadableTokenTextColor(theme);
        const assets = getAssetsForPlayer(player.playerId);
        const isOpen = visibleOpenIds.includes(player.playerId);
        return (
          <div key={player.playerId} className="overflow-hidden rounded-[24px] border border-slate-700 bg-[#0b1422]">
            <button
              type="button"
              onClick={() => toggleOpen(player.playerId)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right"
              style={{ background: `linear-gradient(140deg, ${theme.strong} 0%, ${theme.bg} 100%)`, color: textColor }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black">بازیکن {player.playerId}</div>
                <div className="mt-1 text-xs font-bold opacity-90">{assets.length} دارایی</div>
              </div>
              <div className="flex items-center gap-3">
                <div className={`text-sm font-black ${player.money >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{formatMoney(player.money)}</div>
                {isOpen ? <FaChevronUp /> : <FaChevronDown />}
              </div>
            </button>
            {isOpen ? (
              <div className="space-y-3 bg-[linear-gradient(180deg,#0b1422_0%,#08111d_100%)] p-3">
                {assets.length === 0 ? <div className="rounded-[20px] border border-dashed border-slate-600 bg-slate-900 p-4 text-sm text-slate-300">هنوز ملکی ثبت نشده است.</div> : assets.map((asset) => (
                  <div key={asset.tileIndex} className="rounded-[20px] border border-slate-700 bg-slate-900 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="whitespace-pre-line text-sm font-black text-white">{asset.name}</div>
                        <div className="mt-1 text-xs text-slate-300">اجاره: {formatMoney(asset.currentRent)} • ساخت: {formatMoney(asset.houseCost)}</div>
                        <div className="mt-1 text-xs text-slate-400">{asset.hotel ? 'هتل ساخته شده' : `${asset.houses} خانه`}</div>
                      </div>
                      {asset.type === 'property' ? (
                        <button
                          type="button"
                          onClick={() => onBuild(asset.tileIndex, player.playerId)}
                          disabled={!asset.canBuild || player.playerId !== activePlayerId}
                          className={`rounded-2xl px-3 py-2 text-xs font-black transition ${asset.canBuild ? 'bg-emerald-400 text-slate-950 active:scale-[0.98]' : 'cursor-not-allowed bg-slate-800 text-slate-500'}`}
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
