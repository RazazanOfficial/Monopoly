import { FaClock } from 'react-icons/fa6';

export default function TimerStatusBox({
  label,
  secondsLeft,
  progress,
  helperText,
  metaText,
  isUrgent = false,
  className = '',
  compact = false,
}) {
  const safeProgress = typeof progress === 'number' ? Math.max(0, Math.min(100, progress)) : null;
  const secondsText = Number.isFinite(secondsLeft) ? Math.max(0, secondsLeft) : 0;

  return (
    <div className={`rounded-[24px] border text-[#5a3d2b] shadow-[0_18px_45px_rgba(95,67,43,0.18)] backdrop-blur-md transition ${compact ? 'px-4 py-3' : 'px-4 py-3'} ${isUrgent ? 'border-[#c05d4d] bg-[linear-gradient(180deg,#fff0e9_0%,#eec8bd_100%)]' : 'border-[#d1af8c] bg-[linear-gradient(180deg,#fff8ee_0%,#ecd7bd_100%)]'} ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-black"><FaClock />{label}</div>
          {helperText ? <div className="mt-1 text-[10.5px] font-bold leading-4 text-[#806148]">{helperText}</div> : null}
        </div>
        <div className="shrink-0 text-center">
          <div className={`rounded-full px-3 py-1 text-sm font-black ${isUrgent ? 'bg-[#8f3028] text-white' : 'bg-[#5a3d2b] text-slate-100'}`}>{secondsText} ثانیه</div>
          {metaText ? <div className={`mt-1 text-[10px] font-bold ${isUrgent ? 'text-[#8f3028]' : 'text-[#9a7a61]'}`}>{metaText}</div> : null}
        </div>
      </div>
      {safeProgress !== null ? (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#dcc2a4]">
          <div className={`h-full rounded-full transition-all ${isUrgent ? 'bg-[#b94c3f]' : 'bg-[#8fb879]'}`} style={{ width: `${safeProgress}%` }} />
        </div>
      ) : null}
    </div>
  );
}
