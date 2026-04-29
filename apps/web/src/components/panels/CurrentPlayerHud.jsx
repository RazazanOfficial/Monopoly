import MoneyText from '../ui/MoneyText.jsx';
import { hexToRgba, getReadableTokenTextColor } from '../../utils/color.js';
import { getTokenTheme } from '../../game/tokens.js';

export default function CurrentPlayerHud({ activePlayer, phase, lastAction }) {
  return (
    <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-20 flex justify-center px-16 md:px-24">
      <div
        className="w-[min(720px,100%)] rounded-[28px] border-2 px-4 py-3 shadow-[0_18px_50px_rgba(2,6,23,0.45)] bg-[#334155]"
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
              <div className="text-sm font-black text-white">بازیکن {activePlayer.playerId}</div>
              <div className="mt-1 truncate text-xs font-bold text-white">{activePlayer.inJail ? 'در زندان' : lastAction}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold max-sm:w-full max-sm:justify-between">
            <div className="rounded-2xl border border-black/15 bg-black/75 px-3 py-2"><MoneyText amount={activePlayer.money} /></div>
            <div className="rounded-2xl border border-black/15 bg-white/15 px-3 py-2 text-white">تعداد دارایی: {activePlayer.propertyIds.length}</div>
            <div className="rounded-2xl border border-black/15 bg-white/15 px-3 py-2 text-white">{phase === 'awaitRoll' ? 'آماده پرتاب' : 'بعد از حرکت'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
