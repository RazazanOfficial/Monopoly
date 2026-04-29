import { useMemo } from 'react';
import { getMoneyHighlightClass, getLogToneStyle } from '../../utils/gameUi.js';

function HighlightedLogText({ entry, useDarkText = false }) {
  const parts = entry.text.split(/(\$?\d+\$?)/g);
  const amountColor = getMoneyHighlightClass(entry.moneyDelta, useDarkText);

  return (
    <span>
      {parts.map((part, index) => {
        if (/^\$?\d+\$?$/.test(part)) return <span key={`${entry.id}-${index}`} className={`font-black ${amountColor}`}>{part}</span>;
        return <span key={`${entry.id}-${index}`}>{part}</span>;
      })}
    </span>
  );
}

export default function EventLog({ entries, players }) {
  const playerMap = useMemo(() => Object.fromEntries(players.map((player) => [player.playerId, player])), [players]);

  return (
    <div className="h-full space-y-2 overflow-y-auto pl-1 pr-1" dir="rtl">
      {entries.map((entry) => {
        const sourcePlayer = entry.playerId ? playerMap[entry.playerId] : null;
        const targetPlayer = entry.targetPlayerId ? playerMap[entry.targetPlayerId] : null;
        const surface = getLogToneStyle(entry.tone);
        return (
          <div key={entry.id} className="rounded-[18px] border px-3 py-2 text-sm font-bold leading-6 shadow-[0_8px_22px_rgba(2,6,23,0.22)]" style={{ background: surface.background, borderColor: surface.borderColor, color: surface.color }}>
            <div className="flex items-center justify-between gap-2 text-[11px] font-black opacity-80">
              <div className="flex flex-wrap items-center gap-2">
                {sourcePlayer ? <span>بازیکن {sourcePlayer.playerId}</span> : <span>رویداد بازی</span>}
                {targetPlayer ? <span>→ بازیکن {targetPlayer.playerId}</span> : null}
                {entry.reason ? <span className="rounded-full bg-black/20 px-2 py-0.5">{entry.reason}</span> : null}
              </div>
            </div>
            <div className="mt-1">
              <HighlightedLogText entry={entry} useDarkText={surface.useDarkText} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
