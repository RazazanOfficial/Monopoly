import { useEffect, useMemo, useRef, useState } from 'react';
import { FaGift, FaQuestion, FaXmark } from 'react-icons/fa6';

const deckThemes = {
  chance: {
    label: 'کارت شانس',
    accent: 'from-amber-100 via-yellow-50 to-orange-100',
    border: 'border-amber-300/70',
    chip: 'bg-amber-400 text-amber-950',
    shadow: '0 26px 80px rgba(146,64,14,0.28)',
    icon: <FaQuestion className="text-amber-700" />,
  },
  chest: {
    label: 'کارت صندوق',
    accent: 'from-sky-100 via-cyan-50 to-blue-100',
    border: 'border-sky-300/70',
    chip: 'bg-sky-400 text-sky-950',
    shadow: '0 26px 80px rgba(8,145,178,0.24)',
    icon: <FaGift className="text-sky-700" />,
  },
};

export default function CardRevealModal({ card, isOpen, onClose, originRect, boardRect, lockedUntil }) {
  const [animate, setAnimate] = useState(false);
  const [now, setNow] = useState(Date.now());
  const closeTimerRef = useRef(null);
  const rafRef = useRef(null);

  const theme = deckThemes[card?.deckType] || deckThemes.chance;

  const boardCenter = useMemo(() => {
    const fallbackX = typeof window !== 'undefined' ? window.innerWidth / 2 : 0;
    const fallbackY = typeof window !== 'undefined' ? window.innerHeight / 2 : 0;
    if (!boardRect) return { x: fallbackX, y: fallbackY };
    return { x: boardRect.left + boardRect.width / 2, y: boardRect.top + boardRect.height / 2 };
  }, [boardRect]);

  const startOffset = useMemo(() => {
    if (!originRect) return { x: 0, y: 0 };
    const originX = originRect.left + originRect.width / 2;
    const originY = originRect.top + originRect.height / 2;
    return { x: originX - boardCenter.x, y: originY - boardCenter.y };
  }, [originRect, boardCenter]);

  useEffect(() => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    if (isOpen && card) {
      setAnimate(false);
      rafRef.current = window.requestAnimationFrame(() => setAnimate(true));
    } else {
      setAnimate(false);
    }
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, [isOpen, card]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 150);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!card) return null;

  const canClose = now >= lockedUntil;
  const remainingSeconds = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

  const handleClose = () => {
    if (!canClose) return;
    setAnimate(false);
    closeTimerRef.current = window.setTimeout(() => {
      onClose?.();
      closeTimerRef.current = null;
    }, 220);
  };

  return (
    <div className={`fixed inset-0 z-[2100] flex items-center justify-center bg-slate-950/55 px-4 transition ${isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`} onClick={handleClose} dir="rtl">
      <div className="fixed left-1/2 top-1/2" style={{ transform: 'translate(-50%, -50%)' }}>
        <div
          className={`relative w-[min(92vw,390px)] transition duration-500 ${animate ? 'opacity-100' : 'opacity-0'}`}
          style={{ transform: animate ? 'translate3d(0,0,0) scale(1) rotate(-1.5deg)' : `translate3d(${startOffset.x}px, ${startOffset.y}px, 0) scale(0.08) rotate(-14deg)`, filter: 'drop-shadow(0 14px 40px rgba(2,6,23,0.4))' }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="absolute inset-0 translate-x-5 translate-y-5 rounded-[28px] border border-black/10 bg-white/55" />
          <div className="absolute inset-0 translate-x-2 translate-y-2 rounded-[28px] border border-black/10 bg-white/75" />
          <div className={`relative overflow-hidden rounded-[30px] border bg-gradient-to-br ${theme.accent} ${theme.border} p-5 text-slate-900`} style={{ boxShadow: theme.shadow }}>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.9),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(15,23,42,0.08),transparent_32%)]" />
            <div className="relative z-10">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl border border-black/10 bg-white/70 text-xl shadow-sm">{theme.icon}</div>
                  <div>
                    <div className={`inline-flex rounded-full px-3 py-1 text-[11px] font-black ${theme.chip}`}>{theme.label}</div>
                    <div className="mt-2 text-sm font-bold text-slate-700">برای بازیکن {card.playerId}</div>
                  </div>
                </div>
                <button type="button" onClick={handleClose} disabled={!canClose} className={`grid h-10 w-10 place-items-center rounded-2xl border border-black/10 bg-white/65 transition ${canClose ? 'active:scale-95' : 'cursor-not-allowed opacity-55'}`} aria-label="بستن کارت"><FaXmark /></button>
              </div>
              <div className="mt-5 rounded-[26px] border border-black/10 bg-white/70 p-5 shadow-inner">
                <div className="text-[13px] font-black tracking-[0.24em] text-slate-500">DRAWN CARD</div>
                <div className="mt-3 text-2xl font-black leading-9 text-slate-900">{card.text}</div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 text-xs font-bold text-slate-600">
                <div>{canClose ? 'می‌توانی کارت را ببندی.' : `تا ${remainingSeconds} ثانیه دیگر باز می‌ماند.`}</div>
                <div className="h-2 w-24 overflow-hidden rounded-full bg-black/10"><div className="h-full rounded-full bg-slate-800 transition-[width] duration-150" style={{ width: `${Math.min(100, Math.max(0, ((3000 - Math.max(0, lockedUntil - now)) / 3000) * 100))}%` }} /></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
