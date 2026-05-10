import { FaXmark } from 'react-icons/fa6';

const DRAWER_ANCHOR_OFFSETS = {
  players: 67,
  assets: 123,
  log: 67,
  controls: 123,
  rules: 179,
};

const getDrawerAnchorOffset = (title, position) => {
  if (title === 'بازیکن‌ها') return DRAWER_ANCHOR_OFFSETS.players;
  if (title === 'دارایی‌ها') return DRAWER_ANCHOR_OFFSETS.assets;
  if (title === 'رویدادها') return DRAWER_ANCHOR_OFFSETS.log;
  if (title === 'کنترل بازی') return DRAWER_ANCHOR_OFFSETS.controls;
  if (title === 'قوانین') return DRAWER_ANCHOR_OFFSETS.rules;
  return position === 'left' ? DRAWER_ANCHOR_OFFSETS.players : DRAWER_ANCHOR_OFFSETS.log;
};

export default function DrawerPanel({ title, open, onClose, children, position = 'left' }) {
  const sideClass = position === 'left' ? 'left-3 md:left-4' : 'right-3 md:right-4';
  const translateClass = position === 'left' ? (open ? 'translate-x-0 opacity-100' : '-translate-x-[110%] opacity-0') : (open ? 'translate-x-0 opacity-100' : 'translate-x-[110%] opacity-0');
  const anchorOffsetPx = getDrawerAnchorOffset(title, position);

  return (
    <div
      className={`pointer-events-none absolute z-40 w-[min(92vw,360px)] ${sideClass} ${translateClass} transition duration-300 ease-out`}
      style={{
        top: `calc(env(safe-area-inset-top) + ${anchorOffsetPx}px)`,
        height: 'min(72vh, 680px)',
        maxHeight: `calc(100dvh - env(safe-area-inset-top) - ${anchorOffsetPx + 12}px)`,
      }}
    >
      <div className="pointer-events-auto flex h-full flex-col overflow-hidden rounded-[28px] border border-[#c39a73] bg-[linear-gradient(180deg,#fbf4ea_0%,#f2e2cd_52%,#ead0b1_100%)] shadow-[0_26px_70px_rgba(95,67,43,0.22)]">
        <div className="flex items-center justify-between gap-3 border-b border-[#d4b390] bg-[linear-gradient(180deg,#f7ecdc_0%,#efdbc1_100%)] px-4 py-3" dir="rtl">
          <div className="text-sm font-black text-[#5a3d2b]">{title}</div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#caa27b] bg-[linear-gradient(180deg,#fcf7ef_0%,#f1dfc7_100%)] text-[#6b4c34] transition active:scale-95" aria-label="بستن پنل"><FaXmark /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-[linear-gradient(180deg,#fcf8f0_0%,#f2e4d2_100%)] p-4 no-scrollbar">{children}</div>
      </div>
    </div>
  );
}
