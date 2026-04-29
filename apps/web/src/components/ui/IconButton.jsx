export default function IconButton({ icon, label, isActive, onClick, badge }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex h-12 w-12 items-center justify-center rounded-2xl border shadow-[0_10px_24px_rgba(2,6,23,0.4)] backdrop-blur-md transition active:scale-95 ${isActive ? 'border-cyan-300/60 bg-cyan-300/20 text-cyan-100' : 'border-white/10 bg-slate-950/50 text-white/85'}`}
      aria-label={label}
      title={label}
    >
      <span className="text-lg">{icon}</span>
      {badge ? <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-500 px-1 text-[10px] font-black text-white">{badge}</span> : null}
      <span className="pointer-events-none absolute right-[calc(100%+10px)] whitespace-nowrap rounded-xl border border-white/10 bg-slate-950/85 px-2 py-1 text-[11px] font-bold text-white opacity-0 transition group-hover:opacity-100 max-md:hidden">{label}</span>
    </button>
  );
}
