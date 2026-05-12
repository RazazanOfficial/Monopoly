import { getTokenTheme } from '../../game/tokens.js';
import { getReadableTokenTextColor, hexToRgba } from '../../utils/color.js';
import MoneyText from '../ui/MoneyText.jsx';

export default function CurrentPlayerHud({ activePlayer, phase, statusText }) {
  return (
    <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-20 flex justify-center px-16 md:px-24">
      <div
        className="w-[min(720px,100%)] rounded-[28px] border-2 px-4 py-3 shadow-[0_18px_40px_rgba(95,67,43,0.18)] bg-[linear-gradient(145deg,#fbf4ea_0%,#efdac0_100%)]"
        dir="rtl"
        style={{
          borderColor: hexToRgba(activePlayer.theme?.bg || '#1e293b', 0.95),
          color: getReadableTokenTextColor(activePlayer.theme || getTokenTheme(activePlayer.tokenId)),
        }}
      >
        <div className="flex items-center justify-between gap-3 max-sm:flex-wrap">
          <div className="flex min-w-0 items-center gap-3">
            <img src={activePlayer.img} alt={activePlayer.name} className="h-12 w-12 rounded-full object-cover shadow-md" />
            <div className="min-w-0">
              <div className="text-sm font-black text-[#5a3d2b]">بازیکن {activePlayer.playerId}</div>
              <div className="mt-1 truncate text-xs font-bold text-[#8b6b51]">{statusText}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold max-sm:w-full max-sm:justify-between">
            <div className="rounded-2xl border border-[#d2b18d] bg-white/55 px-3 py-2"><MoneyText amount={activePlayer.money} /></div>
            <div className="rounded-2xl border border-[#d2b18d] bg-white/45 px-3 py-2 text-[#6b503a]">تعداد دارایی: {activePlayer.propertyIds.length}</div>
            <div className="rounded-2xl border border-[#d2b18d] bg-white/45 px-3 py-2 text-[#6b503a]">{phase === 'awaitRoll' ? 'آماده پرتاب' : 'بعد از حرکت'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
