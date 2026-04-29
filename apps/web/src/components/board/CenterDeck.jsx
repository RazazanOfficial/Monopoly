import { forwardRef } from 'react';
import { FaGift, FaQuestion } from 'react-icons/fa6';

const CenterDeck = forwardRef(function CenterDeck({ type }, ref) {
  const isChance = type === 'chance';
  const Icon = isChance ? FaQuestion : FaGift;
  const accent = isChance ? 'from-amber-200 via-yellow-100 to-orange-100 border-amber-300/80 text-amber-950' : 'from-sky-200 via-cyan-100 to-blue-100 border-sky-300/80 text-sky-950';
  const ring = isChance ? 'shadow-[0_16px_28px_rgba(217,119,6,0.24)]' : 'shadow-[0_16px_28px_rgba(14,165,233,0.20)]';

  return (
    <div ref={ref} className={`relative h-[22%] w-[28%] min-h-[92px] min-w-[108px] ${ring}`}>
      <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-[22px] border border-white/50 bg-white/35" />
      <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-[22px] border border-white/60 bg-white/55" />
      <div className={`relative flex h-full w-full flex-col items-center justify-center rounded-[24px] border bg-gradient-to-br ${accent} px-3 py-3 text-center`}>
        <div className="grid h-9 w-9 place-items-center rounded-2xl border border-black/10 bg-white/65 text-base shadow-sm"><Icon /></div>
        <div className="mt-2 text-[clamp(10px,1.35cqmin,14px)] font-black">{isChance ? 'کارت شانس' : 'کارت صندوق'}</div>
        <div className="mt-1 text-[clamp(8px,1.1cqmin,11px)] font-bold opacity-75">Deck</div>
      </div>
    </div>
  );
});

export default CenterDeck;
