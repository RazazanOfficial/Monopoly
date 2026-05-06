import { useMemo, useState } from 'react';
import { formatJalaliLogDate, getFallbackLogReason, getLogToneStyle } from '../../utils/logUi.js';

function HighlightedLogText({ entry }) {
  const text = entry.text || '';
  const pattern = /(بازیکن\s*)(\d+)|(\$?\d+\$?)/g;
  const nodes = [];
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(<span key={`${entry.id}-t-${lastIndex}`}>{text.slice(lastIndex, match.index)}</span>);

    if (match[1] && match[2]) {
      nodes.push(
        <span key={`${entry.id}-p-${match.index}`}>
          {match[1]}<span className="font-black text-rose-700">{match[2]}</span>
        </span>
      );
    } else if (match[3]) {
      nodes.push(<span key={`${entry.id}-m-${match.index}`} className="font-black text-rose-700">{match[3]}</span>);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) nodes.push(<span key={`${entry.id}-t-end`}>{text.slice(lastIndex)}</span>);
  return <span>{nodes}</span>;
}

export default function EventLog({ entries, players }) {
  const PAGE_SIZE = 8;
  const [page, setPage] = useState(1);
  const playerMap = useMemo(() => Object.fromEntries(players.map((player) => [player.playerId, player])), [players]);
  const totalPages = Math.max(1, Math.ceil((entries?.length || 0) / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedEntries = (entries || []).slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3" dir="rtl">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pl-1 pr-1">
        {pagedEntries.map((entry) => {
          const sourcePlayer = entry.playerId ? playerMap[entry.playerId] : null;
          const targetPlayer = entry.targetPlayerId ? playerMap[entry.targetPlayerId] : null;
          const surface = getLogToneStyle(entry.tone);
          const reason = entry.reason || getFallbackLogReason(entry.tone);
          return (
            <div key={entry.id} className="rounded-[18px] border px-3 py-2 text-sm font-bold leading-6 shadow-[0_8px_22px_rgba(2,6,23,0.22)]" style={{ background: surface.background, borderColor: surface.borderColor, color: surface.color }}>
              <div className="flex items-start justify-between gap-3 text-[11px] font-black opacity-85">
                <div className="flex flex-wrap items-center gap-2">
                  {sourcePlayer ? <span>بازیکن <span className="text-rose-700">{sourcePlayer.playerId}</span></span> : <span>رویداد بازی</span>}
                  {targetPlayer ? <span>→ بازیکن <span className="text-rose-700">{targetPlayer.playerId}</span></span> : null}
                  <span className="rounded-full bg-black/80 px-2 py-0.5 text-slate-200">{reason}</span>
                </div>
                <span className="shrink-0 rounded-full bg-white/45 px-2 py-0.5 text-[10px] font-black text-[#5a3d2b]">{formatJalaliLogDate(entry.at)}</span>
              </div>
              <div className="mt-1">
                <HighlightedLogText entry={entry} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 rounded-[18px] border border-[#d2b08d] bg-white/45 px-3 py-2 text-[11px] font-black text-[#5a3d2b]">
        <button
          type="button"
          onClick={() => setPage((current) => Math.max(1, current - 1))}
          disabled={safePage <= 1}
          className={`rounded-full px-3 py-1 transition ${safePage <= 1 ? 'cursor-not-allowed bg-[#eadbc8] text-[#a58b72]' : 'bg-black/80 text-slate-200 active:scale-95'}`}
        >
          جدیدتر
        </button>
        <div className="rounded-full bg-black/80 px-3 py-1 text-slate-200 shadow-sm">صفحه {safePage} از {totalPages} • {(entries || []).length} رویداد</div>
        <button
          type="button"
          onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          disabled={safePage >= totalPages}
          className={`rounded-full px-3 py-1 transition ${safePage >= totalPages ? 'cursor-not-allowed bg-[#eadbc8] text-[#a58b72]' : 'bg-black/80 text-slate-200 active:scale-95'}`}
        >
          قدیمی‌تر
        </button>
      </div>
    </div>
  );
}
