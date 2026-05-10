import MoneyText from '../ui/MoneyText.jsx';
import { getTokenTheme } from '../../game/tokens.js';
import { hexToRgba } from '../../utils/color.js';

export default function PlayerSummaryCard({ player, isCurrent = false }) {
  const theme = player.theme || getTokenTheme(player.tokenId);
  const assetCount = player.propertyIds?.length || 0;

  return (
    <div
      dir="rtl"
      className="rounded-[22px] border p-3 shadow-[0_10px_24px_rgba(95,67,43,0.14)]"
      style={{
        background: isCurrent ? 'linear-gradient(145deg,#f6ead6 0%,#ecd3b2 100%)' : 'linear-gradient(145deg,#fcf6ed 0%,#f1dfc6 100%)',
        borderColor: isCurrent ? hexToRgba(theme.bg, 0.42) : '#d5b28e',
        color: '#5a3d2b',
      }}
    >
      <div className="flex items-center gap-3">
        <img src={player.img} alt={player.name} className="h-12 w-12 rounded-2xl border-2 object-cover shadow-md" style={{ borderColor: hexToRgba(theme.bg, 0.55) }} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-black">
            <span>بازیکن {player.playerId}</span>
            {isCurrent ? <span className="rounded-full bg-black/80 px-2 py-0.5 text-[10px] text-slate-100">نوبت فعلی</span> : null}
            {player.bankrupt ? <span className="rounded-full bg-[#d8b2a9]/70 px-2 py-0.5 text-[10px] text-[#70423b]">ورشکسته</span> : null}
            {player.inJail ? <span className="rounded-full bg-[#ead8b2]/80 px-2 py-0.5 text-[10px] text-[#7a5a2a]">زندان</span> : null}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold" style={{ color: '#8b6b51' }}>
            <span className="rounded-full border border-[#d4b390] bg-white/45 px-2 py-0.5"><MoneyText amount={player.money} /></span>
            <span className="rounded-full border border-[#d4b390] bg-white/45 px-2 py-0.5">تعداد دارایی: {assetCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
