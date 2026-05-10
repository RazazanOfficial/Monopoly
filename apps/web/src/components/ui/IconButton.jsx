export default function IconButton({ icon, label, isActive, onClick, badge, tooltipSide = 'left' }) {
  const tooltipSideClass = tooltipSide === 'right' ? 'left-[calc(100%+10px)]' : 'right-[calc(100%+10px)]';
  const hasBadge = badge !== null && badge !== undefined && badge !== false;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex h-12 w-12 items-center justify-center rounded-2xl border shadow-[0_12px_24px_rgba(95,67,43,0.18)] transition active:scale-95 ${isActive ? 'border-[#b58c64] bg-[linear-gradient(180deg,#f5e8d4_0%,#e7caa7_100%)] text-[#5a3d2b]' : 'border-[#cfb08f] bg-[linear-gradient(180deg,#fbf6ee_0%,#f0dec5_100%)] text-[#75543b]'}`}
      aria-label={label}
      title={label}
    >
      <span className="text-lg">{icon}</span>
      {hasBadge ? <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-500 px-1 text-[10px] font-black text-white">{badge}</span> : null}
      <span className={`pointer-events-none absolute ${tooltipSideClass} whitespace-nowrap rounded-xl border border-[#cfb08f] bg-[linear-gradient(180deg,#fdf8f1_0%,#f2e1cb_100%)] px-2 py-1 text-[11px] font-bold text-[#6d503a] opacity-0 shadow-[0_8px_18px_rgba(95,67,43,0.12)] transition group-hover:opacity-100 max-md:hidden`}>
        {label}
      </span>
    </button>
  );
}
