import { forwardRef } from 'react';
import { FaGift, FaQuestion } from 'react-icons/fa6';

const CenterDeck = forwardRef(function CenterDeck({ type, compact = false }, ref) {
  const isChance = type === 'chance';
  const Icon = isChance ? FaQuestion : FaGift;
  const accent = isChance ? 'from-amber-100 via-[#fff8e7] to-[#f2dfb5] border-[#d7b365] text-[#6b4d1f]' : 'from-sky-100 via-[#f3fbff] to-[#d5ebf3] border-[#90b8c9] text-[#355a6a]';
  const woodShadow = isChance ? 'shadow-[0_18px_30px_rgba(169,117,49,0.20)]' : 'shadow-[0_18px_30px_rgba(93,132,145,0.18)]';

  return (
    <div
      ref={ref}
      className={`relative ${compact ? 'h-[70px] w-[150px]' : 'h-[104px] w-[214px]'} max-w-[42cqw] ${woodShadow}`}
    >
      <div className="absolute inset-0 rounded-[22px] border-[3px] border-[#8b613e] bg-[linear-gradient(180deg,#c79b71_0%,#9f734e_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]" />
      <div className={`absolute inset-[5px] flex flex-col items-center justify-center rounded-[18px] border bg-gradient-to-br ${accent} px-3 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]`}>
        <div className={`${compact ? 'h-7 w-7 rounded-lg text-xs' : 'h-8 w-8 rounded-xl text-sm'} grid place-items-center border border-black/10 bg-white/55 shadow-sm`}><Icon /></div>
        <div className={`${compact ? 'mt-0.5 text-[10px]' : 'mt-1 text-[12px]'} font-black leading-tight`}>{isChance ? 'کارت شانس' : 'کارت صندوق'}</div>
      </div>
    </div>
  );
});

export default CenterDeck;
