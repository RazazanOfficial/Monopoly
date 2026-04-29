import MoneyText from '../ui/MoneyText.jsx';
import { hexToRgba, getReadableTokenTextColor } from '../../utils/color.js';
import { getTokenTheme } from '../../game/tokens.js';

export default function PlayerSummaryCard({ player, isCurrent = false }) {
  const theme = player.theme || getTokenTheme(player.tokenId);
  const textColor = getReadableTokenTextColor(theme);

  return (
    <div
      dir="rtl"
      className="rounded-[22px] border p-3 shadow-[0_10px_30px_rgba(2,6,23,0.24)]"
      style={{
        background: `linear-gradient(145deg, ${theme.strong} 0%, ${theme.bg} 58%, ${theme.accent} 100%)`,
        borderColor: isCurrent ? hexToRgba(theme.bg, 0.95) : hexToRgba(theme.bg, 0.72),
        color: textColor,
      }}
    >
      <div className="flex items-center gap-3">
        <img src={player.img} alt={player.name} className="h-12 w-12 rounded-2xl border border-white/65 object-cover shadow-md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-black">
            <span>بازیکن {player.playerId}</span>
            {player.bankrupt ? <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px]">ورشکسته</span> : null}
            {player.inJail ? <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px]">زندان</span> : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-bold" style={{ color: hexToRgba(textColor === '#ffffff' ? '#ffffff' : '#0f172a', 0.84) }}>
            <MoneyText amount={player.money} /><span>•</span><span>{player.propertyIds.length} ملک</span><span>•</span><span>خانه {player.position}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
