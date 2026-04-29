export default function DrawerPanel({ title, open, onClose, children, position = 'left' }) {
  const sideClass = position === 'left' ? 'left-3 md:left-4' : 'right-3 md:right-4';
  const translateClass = position === 'left'
    ? (open ? 'translate-x-0 opacity-100' : '-translate-x-[110%] opacity-0')
    : (open ? 'translate-x-0 opacity-100' : 'translate-x-[110%] opacity-0');

  return (
    <div className={`pointer-events-none absolute top-[calc(env(safe-area-inset-top)+64px)] z-40 h-[min(72vh,680px)] w-[min(92vw,360px)] ${sideClass} ${translateClass} transition duration-300 ease-out`}>
      <div className="pointer-events-auto flex h-full flex-col overflow-hidden rounded-[28px] border border-slate-700 bg-[linear-gradient(180deg,#0e1827_0%,#0a1220_52%,#09111d_100%)] shadow-[0_26px_90px_rgba(2,6,23,0.66)] bg-slate-800">
        <div className="flex items-center justify-between gap-3 border-b border-slate-700/90b bg-slate-800 px-4 py-3" dir="rtl">
          <div className="text-sm font-black text-white">{title}</div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-slate-400 bg-slate-900 text-white transition active:scale-95" aria-label="بستن پنل">×</button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-slate-800 p-4 no-scrollbar">{children}</div>
      </div>
    </div>
  );
}
