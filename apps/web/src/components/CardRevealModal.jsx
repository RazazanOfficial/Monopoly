import { useEffect, useMemo, useRef, useState } from 'react';
import { FaGift, FaQuestion, FaXmark } from 'react-icons/fa6';

const deckThemes = {
  chance: {
    label: 'کارت شانس',
    accent: 'from-[#fff4cc] via-[#ffe89e] to-[#f8d36e]',
    border: 'border-[#b7791f]',
    chip: 'bg-[#facc15] text-[#5b3a00]',
    shadow: '0 26px 80px rgba(120,53,15,0.30)',
    icon: <FaQuestion className="text-[#9a5b13]" />,
  },
  chest: {
    label: 'کارت صندوق',
    accent: 'from-[#def5ff] via-[#b8eaff] to-[#7dd3fc]',
    border: 'border-[#0369a1]',
    chip: 'bg-[#38bdf8] text-[#083344]',
    shadow: '0 26px 80px rgba(8,145,178,0.24)',
    icon: <FaGift className="text-[#0c4a6e]" />,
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
    <div className={`fixed inset-0 z-[2100] flex items-center justify-center bg-[#20140d]/55 px-4 transition ${isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`} onClick={handleClose} dir="rtl">
      <div className="fixed left-1/2 top-1/2" style={{ transform: 'translate(-50%, -50%)' }}>
        <div
          className={`relative w-[min(92vw,420px)] transition duration-500 ${animate ? 'opacity-100' : 'opacity-0'}`}
          style={{ transform: animate ? 'translate3d(0,0,0) scale(1) rotate(-1deg)' : `translate3d(${startOffset.x}px, ${startOffset.y}px, 0) scale(0.08) rotate(-14deg)`, filter: 'drop-shadow(0 18px 40px rgba(36,22,12,0.38))' }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="absolute inset-0 rounded-[34px] border-[5px] border-[#6b4226] bg-[linear-gradient(135deg,#8a5b36_0%,#704527_42%,#9c6a43_100%)] shadow-[0_26px_80px_rgba(60,32,14,0.38)]" />
          <div className="absolute inset-[10px] rounded-[28px] border-[3px] border-[#4f301c] bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.12),transparent_32%),linear-gradient(180deg,rgba(76,47,28,0.18),rgba(28,18,10,0.08))]" />
          {[0, 1].map((index) => (
            <div
              key={index}
              className={`absolute left-1/2 top-[48%] h-[66%] w-[72%] rounded-[24px] border-2 bg-gradient-to-br ${theme.accent} ${theme.border}`}
              style={{
                transform: `translate(-50%, -50%) translate(${index * 10 + 8}px, ${index * 7 + 4}px) rotate(${index === 0 ? -7 : 4}deg)`,
                opacity: 0.72 - index * 0.12,
              }}
            />
          ))}
          <div className={`relative overflow-hidden rounded-[32px] border-[3px] bg-gradient-to-br ${theme.accent} ${theme.border} m-[18px] p-5 text-[#342515]`} style={{ boxShadow: theme.shadow }}>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.84),transparent_36%),radial-gradient(circle_at_bottom_right,rgba(64,43,23,0.08),transparent_36%),repeating-linear-gradient(135deg,rgba(255,255,255,0.04)_0px,rgba(255,255,255,0.04)_8px,transparent_8px,transparent_16px)]" />
            <div className="relative z-10">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl border border-black/10 bg-white/72 text-xl shadow-sm">{theme.icon}</div>
                  <div>
                    <div className={`inline-flex rounded-full px-3 py-1 text-[11px] font-black ${theme.chip}`}>{theme.label}</div>
                    <div className="mt-2 text-sm font-bold text-[#5b4634]">برای بازیکن {card.playerId}</div>
                  </div>
                </div>
                <button type="button" onClick={handleClose} disabled={!canClose} className={`grid h-10 w-10 place-items-center rounded-2xl border border-black/10 bg-white/68 transition ${canClose ? 'active:scale-95' : 'cursor-not-allowed opacity-55'}`} aria-label="بستن کارت"><FaXmark /></button>
              </div>
              <div className="mt-5 rounded-[26px] border border-black/10 bg-white/68 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
                <div className="text-[13px] font-black tracking-[0.24em] text-[#7a6553]">DRAWN CARD</div>
                <div className="mt-3 text-2xl font-black leading-9 text-[#2f241b]">{card.text}</div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 text-xs font-bold text-[#5b4634]">
                <div>{canClose ? 'می‌توانی کارت را ببندی.' : `تا ${remainingSeconds} ثانیه دیگر باز می‌ماند.`}</div>
                <div className="h-2 w-24 overflow-hidden rounded-full bg-black/10"><div className="h-full rounded-full bg-[#4f301c] transition-[width] duration-150" style={{ width: `${Math.min(100, Math.max(0, ((3000 - Math.max(0, lockedUntil - now)) / 3000) * 100))}%` }} /></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
