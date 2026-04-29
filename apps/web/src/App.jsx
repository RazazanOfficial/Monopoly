import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { FaBars, FaChevronDown, FaChevronUp, FaGift, FaHandshake, FaHouse, FaQuestion, FaRectangleList, FaRotateRight, FaUsers, FaXmark } from 'react-icons/fa6';
import { boardData, formatMoney, getTilePosition } from './components/constants';
import BoardTile from './components/BoardTile';
import CardRevealModal from './components/CardRevealModal';
import Dice3D from './components/Dice3D';
import ModalTileInfo from './components/ModalTileInfo';
import { applyRoll, buildOnTile, buyPendingProperty, canBuildOnTile, canStartTrade, createInitialGameState, endTurn, executeTrade, getPlayerAssets, hydrateSavedState, resetGame, skipPendingProperty } from './game/engine.js';
import { getTokenTheme } from './game/tokens.js';

const STORAGE_KEY = 'monopoly-web-local-v5';
const drawerLabels = { players: 'بازیکن‌ها', assets: 'دارایی‌ها', log: 'رویدادها', controls: 'کنترل بازی' };
const SOUND_FILES = {
  diceRoll: '/sounds/dice-roll.mp3',
  tileStep: '/sounds/tile-step.mp3',
  buyPrompt: '/sounds/buy-prompt.mp3',
  cardReveal: '/sounds/card-reveal.mp3',
  moneyGain: '/sounds/money-gain.mp3',
  moneyLoss: '/sounds/money-loss.mp3',
};

const getInitialState = () => {
  if (typeof window === 'undefined') return createInitialGameState({ playerCount: 4 });
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    return hydrateSavedState(parsed) || createInitialGameState({ playerCount: 4 });
  } catch {
    return createInitialGameState({ playerCount: 4 });
  }
};

const extractDisplayPositions = (players) => players.map((player) => player.position);
const formatBurstAmount = (amount) => `${amount > 0 ? '+' : ''}${formatMoney(amount)}`;

const hexToRgba = (hex, alpha) => {
  const safe = (hex || '#111827').replace('#', '');
  const normalized = safe.length === 3 ? safe.split('').map((char) => char + char).join('') : safe;
  const bigint = parseInt(normalized, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

function IconButton({ icon, label, isActive, onClick, badge }) {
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

function DrawerPanel({ title, open, onClose, children, position = 'left' }) {
  const sideClass = position === 'left' ? 'left-3 md:left-4' : 'right-3 md:right-4';
  const translateClass = position === 'left' ? (open ? 'translate-x-0 opacity-100' : '-translate-x-[110%] opacity-0') : (open ? 'translate-x-0 opacity-100' : 'translate-x-[110%] opacity-0');
  return (
    <div className={`pointer-events-none absolute top-[calc(env(safe-area-inset-top)+64px)] z-40 h-[min(72vh,680px)] w-[min(92vw,360px)] ${sideClass} ${translateClass} transition duration-300 ease-out`}>
      <div className="pointer-events-auto flex h-full flex-col overflow-hidden rounded-[28px] border border-white/12 bg-slate-950/84 shadow-[0_22px_80px_rgba(2,6,23,0.58)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3" dir="rtl">
          <div className="text-sm font-black text-white">{title}</div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 transition active:scale-95" aria-label="بستن پنل"><FaXmark /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4 no-scrollbar">{children}</div>
      </div>
    </div>
  );
}

function MoneyText({ amount }) {
  const colorClass = amount >= 0 ? 'text-emerald-300' : 'text-rose-300';
  return <span className={`font-black ${colorClass}`}>{formatMoney(amount)}</span>;
}

function PlayerSummaryCard({ player, isCurrent = false }) {
  const theme = player.theme || getTokenTheme(player.tokenId);
  return (
    <div dir="rtl" className="rounded-[22px] border p-3" style={{ background: isCurrent ? hexToRgba(theme.bg, 0.2) : 'rgba(255,255,255,0.05)', borderColor: isCurrent ? hexToRgba(theme.bg, 0.66) : 'rgba(255,255,255,0.1)', color: theme.text }}>
      <div className="flex items-center gap-3">
        <img src={player.img} alt={player.name} className="h-12 w-12 rounded-2xl border border-white/70 object-cover shadow-md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-black">
            <span>بازیکن {player.playerId}</span>
            {player.bankrupt ? <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px]">ورشکسته</span> : null}
            {player.inJail ? <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px]">زندان</span> : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] opacity-80">
            <MoneyText amount={player.money} /><span>•</span><span>{player.propertyIds.length} ملک</span><span>•</span><span>خانه {player.position}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AssetsAccordion({ players, getAssetsForPlayer, onBuild, activePlayerId }) {
  const [openId, setOpenId] = useState(players[0]?.playerId ?? null);

  useEffect(() => {
    if (!players.some((player) => player.playerId === openId)) setOpenId(players[0]?.playerId ?? null);
  }, [players, openId]);

  return (
    <div className="space-y-3" dir="rtl">
      {players.map((player) => {
        const theme = player.theme || getTokenTheme(player.tokenId);
        const assets = getAssetsForPlayer(player.playerId);
        const isOpen = openId === player.playerId;
        return (
          <div key={player.playerId} className="overflow-hidden rounded-[24px] border border-white/10 bg-white/[0.04]">
            <button
              type="button"
              onClick={() => setOpenId((current) => (current === player.playerId ? null : player.playerId))}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right"
              style={{ background: hexToRgba(theme.bg, 0.92), color: theme.text }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black">بازیکن {player.playerId}</div>
                <div className="mt-1 text-xs opacity-85">{assets.length} دارایی</div>
              </div>
              <div className="flex items-center gap-3">
                <div className={`text-sm font-black ${player.money >= 0 ? 'text-emerald-200' : 'text-rose-200'}`}>{formatMoney(player.money)}</div>
                {isOpen ? <FaChevronUp /> : <FaChevronDown />}
              </div>
            </button>
            {isOpen ? (
              <div className="space-y-3 p-3">
                {assets.length === 0 ? <div className="rounded-[20px] border border-dashed border-white/15 bg-white/[0.03] p-4 text-sm text-white/60">هنوز ملکی ثبت نشده است.</div> : assets.map((asset) => (
                  <div key={asset.tileIndex} className="rounded-[20px] border border-white/10 bg-white/5 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-black text-white whitespace-pre-line">{asset.name}</div>
                        <div className="mt-1 text-xs text-white/65">اجاره: {formatMoney(asset.currentRent)} • ساخت: {formatMoney(asset.houseCost)}</div>
                        <div className="mt-1 text-xs text-white/50">{asset.hotel ? 'هتل ساخته شده' : `${asset.houses} خانه`}</div>
                      </div>
                      {asset.type === 'property' ? (
                        <button
                          type="button"
                          onClick={() => onBuild(asset.tileIndex, player.playerId)}
                          disabled={!asset.canBuild || player.playerId !== activePlayerId}
                          className={`rounded-2xl px-3 py-2 text-xs font-black transition ${asset.canBuild ? 'bg-emerald-400 text-slate-950 active:scale-[0.98]' : 'cursor-not-allowed bg-white/10 text-white/35'}`}
                        >
                          ساخت
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function HighlightedLogText({ entry }) {
  const parts = entry.text.split(/(\d+\$)/g);
  const amountColor = entry.moneyDelta == null ? '' : entry.moneyDelta >= 0 ? 'text-emerald-300' : 'text-rose-300';
  return (
    <span>
      {parts.map((part, index) => {
        if (/^\d+\$$/.test(part)) return <span key={`${entry.id}-${index}`} className={`font-black ${amountColor || 'text-white'}`}>{part}</span>;
        return <span key={`${entry.id}-${index}`}>{part}</span>;
      })}
    </span>
  );
}

function EventLog({ entries, players }) {
  const playerMap = useMemo(() => Object.fromEntries(players.map((player) => [player.playerId, player])), [players]);
  return (
    <div className="space-y-2" dir="rtl">
      {entries.map((entry) => {
        const player = entry.playerId ? playerMap[entry.playerId] : null;
        const theme = player?.theme || (player ? getTokenTheme(player.tokenId) : null);
        const background = theme ? hexToRgba(theme.bg, 0.28) : 'rgba(255,255,255,0.05)';
        const borderColor = theme ? hexToRgba(theme.bg, 0.5) : 'rgba(255,255,255,0.1)';
        const color = theme?.text || '#f8fafc';
        return (
          <div key={entry.id} className="rounded-[18px] border px-3 py-2 text-sm leading-6" style={{ background, borderColor, color }}>
            <HighlightedLogText entry={entry} />
          </div>
        );
      })}
    </div>
  );
}

function PendingPrompt({ pendingTile, currentPlayer, onBuy, onSkip }) {
  if (!pendingTile || !currentPlayer) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center px-4">
      <div className="pointer-events-auto w-[min(92%,430px)] rounded-[28px] border border-emerald-300/25 bg-slate-950/92 p-4 shadow-[0_24px_70px_rgba(2,6,23,0.66)] backdrop-blur-xl" dir="rtl">
        <div className="text-sm font-black text-emerald-100">فرصت خرید</div>
        <div className="mt-2 text-sm leading-7 text-white/85">بازیکن {currentPlayer.playerId} روی <span className="font-black text-white">{pendingTile.name.replace(/\n/g, ' ')}</span> فرود آمده است. قیمت این خانه <span className="font-black text-emerald-300">{formatMoney(pendingTile.price)}</span> است.</div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onBuy} className="rounded-2xl bg-white px-3 py-3 text-sm font-black text-slate-950 active:scale-[0.99]">خرید</button>
          <button type="button" onClick={onSkip} className="rounded-2xl border border-white/20 bg-transparent px-3 py-3 text-sm font-black text-white active:scale-[0.99]">رد کردن</button>
        </div>
      </div>
    </div>
  );
}

const CenterDeck = forwardRef(function CenterDeck({ type }, ref) {
  const isChance = type === 'chance';
  const Icon = isChance ? FaQuestion : FaGift;
  const accent = isChance ? 'from-amber-200 via-yellow-100 to-orange-100 border-amber-300/80 text-amber-950' : 'from-sky-200 via-cyan-100 to-blue-100 border-sky-300/80 text-sky-950';
  const ring = isChance ? 'shadow-[0_16px_28px_rgba(217,119,6,0.24)]' : 'shadow-[0_16px_28px_rgba(14,165,233,0.20)]';
  return (
    <div ref={ref} className={`relative h-[22%] w-[28%] min-h-[92px] min-w-[108px] ${ring}`}>
      <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-[22px] border border-white/50 bg-white/35" />
      <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-[22px] border border-white/60 bg-white/55" />
      <div className={`relative flex h-full w-full flex-col items-center justify-center rounded-[24px] border bg-gradient-to-br ${accent} px-3 py-3 text-center`}>
        <div className="grid h-9 w-9 place-items-center rounded-2xl border border-black/10 bg-white/65 text-base shadow-sm"><Icon /></div>
        <div className="mt-2 text-[clamp(10px,1.35cqmin,14px)] font-black">{isChance ? 'کارت شانس' : 'کارت صندوق'}</div>
        <div className="mt-1 text-[clamp(8px,1.1cqmin,11px)] font-bold opacity-75">Deck</div>
      </div>
    </div>
  );
});

function TradeModal({ isOpen, activePlayer, players, getAssetsForPlayer, onClose, onConfirm }) {
  const targets = players.filter((player) => player.playerId !== activePlayer.playerId && !player.bankrupt);
  const [targetPlayerId, setTargetPlayerId] = useState(targets[0]?.playerId ?? null);
  const [offerCash, setOfferCash] = useState('');
  const [requestCash, setRequestCash] = useState('');
  const [offerPropertyIds, setOfferPropertyIds] = useState([]);
  const [requestPropertyIds, setRequestPropertyIds] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    setTargetPlayerId(targets[0]?.playerId ?? null);
    setOfferCash('');
    setRequestCash('');
    setOfferPropertyIds([]);
    setRequestPropertyIds([]);
  }, [isOpen]);

  if (!isOpen) return null;
  const targetPlayer = players.find((player) => player.playerId === Number(targetPlayerId));
  const myAssets = getAssetsForPlayer(activePlayer.playerId);
  const targetAssets = targetPlayer ? getAssetsForPlayer(targetPlayer.playerId) : [];
  const toggleSelection = (setter, value) => setter((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));

  const confirmTrade = () => {
    if (!targetPlayer) return;
    onConfirm({
      targetPlayerId: targetPlayer.playerId,
      offerCash: Number(offerCash) || 0,
      requestCash: Number(requestCash) || 0,
      offerPropertyIds,
      requestPropertyIds,
    });
  };

  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-slate-950/60 px-4" dir="rtl" onClick={onClose}>
      <div className="w-[min(94vw,760px)] rounded-[32px] border border-white/12 bg-slate-950/94 p-5 shadow-[0_24px_70px_rgba(2,6,23,0.66)] backdrop-blur-xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-black text-white">معامله</div>
            <div className="mt-1 text-xs text-white/55">فقط بازیکنِ در نوبت می‌تواند با یک بازیکن دیگر معامله کند.</div>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/5 text-white/80"><FaXmark /></button>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[220px_1fr]">
          <div className="space-y-3 rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
            <label className="block text-xs font-black text-white/70">طرف معامله</label>
            <select value={targetPlayerId ?? ''} onChange={(event) => setTargetPlayerId(Number(event.target.value))} className="w-full rounded-2xl border border-white/10 bg-slate-900 px-3 py-3 text-sm text-white outline-none">
              {targets.map((player) => <option key={player.playerId} value={player.playerId}>بازیکن {player.playerId}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-white/70">پولِ پیشنهادی
                <input value={offerCash} onChange={(event) => setOfferCash(event.target.value.replace(/[^\d]/g, ''))} className="mt-1 w-full rounded-2xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none" placeholder="0" />
              </label>
              <label className="text-xs text-white/70">پولِ درخواستی
                <input value={requestCash} onChange={(event) => setRequestCash(event.target.value.replace(/[^\d]/g, ''))} className="mt-1 w-full rounded-2xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none" placeholder="0" />
              </label>
            </div>
            <button type="button" onClick={confirmTrade} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950 active:scale-[0.99]">
              <FaHandshake />ثبت معامله
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
              <div className="text-sm font-black text-white">دارایی‌های بازیکن {activePlayer.playerId}</div>
              <div className="mt-3 space-y-2 max-h-[42vh] overflow-auto pr-1 no-scrollbar">
                {myAssets.length === 0 ? <div className="rounded-2xl border border-dashed border-white/15 p-3 text-xs text-white/55">ملکی برای معامله ندارد.</div> : myAssets.map((asset) => (
                  <label key={asset.tileIndex} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white">
                    <input type="checkbox" checked={offerPropertyIds.includes(asset.tileIndex)} onChange={() => toggleSelection(setOfferPropertyIds, asset.tileIndex)} className="mt-1" />
                    <div className="min-w-0 flex-1">
                      <div className="font-black whitespace-pre-line">{asset.name}</div>
                      <div className="mt-1 text-xs text-white/55">اجاره {formatMoney(asset.currentRent)}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
              <div className="text-sm font-black text-white">دارایی‌های بازیکن {targetPlayer?.playerId ?? '-'}</div>
              <div className="mt-3 space-y-2 max-h-[42vh] overflow-auto pr-1 no-scrollbar">
                {!targetPlayer || targetAssets.length === 0 ? <div className="rounded-2xl border border-dashed border-white/15 p-3 text-xs text-white/55">دارایی قابل معامله‌ای ندارد.</div> : targetAssets.map((asset) => (
                  <label key={asset.tileIndex} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white">
                    <input type="checkbox" checked={requestPropertyIds.includes(asset.tileIndex)} onChange={() => toggleSelection(setRequestPropertyIds, asset.tileIndex)} className="mt-1" />
                    <div className="min-w-0 flex-1">
                      <div className="font-black whitespace-pre-line">{asset.name}</div>
                      <div className="mt-1 text-xs text-white/55">اجاره {formatMoney(asset.currentRent)}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const initialGameRef = useRef(null);
  if (!initialGameRef.current) initialGameRef.current = getInitialState();

  const [gameState, setGameState] = useState(initialGameRef.current);
  const [displayPositions, setDisplayPositions] = useState(() => extractDisplayPositions(initialGameRef.current.players));
  const [diceValues, setDiceValues] = useState(() => initialGameRef.current.dice || [1, 1]);
  const [isDiceRolling, setIsDiceRolling] = useState(false);
  const [isPieceAnimating, setIsPieceAnimating] = useState(false);
  const [steppedOnTile, setSteppedOnTile] = useState(null);
  const [activeTile, setActiveTile] = useState(null);
  const [activeTileRect, setActiveTileRect] = useState(null);
  const [boardRect, setBoardRect] = useState(null);
  const [openDrawer, setOpenDrawer] = useState(null);
  const [viewport, setViewport] = useState(() => ({ width: typeof window !== 'undefined' ? window.innerWidth : 1280, height: typeof window !== 'undefined' ? window.innerHeight : 820 }));
  const [cardReveal, setCardReveal] = useState(null);
  const [moneyBursts, setMoneyBursts] = useState([]);
  const [tradeOpen, setTradeOpen] = useState(false);

  const boardRef = useRef(null);
  const chanceDeckRef = useRef(null);
  const chestDeckRef = useRef(null);
  const animationRefs = useRef([]);
  const moneyBurstTimersRef = useRef([]);
  const audioContextRef = useRef(null);
  const soundBuffersRef = useRef({});
  const soundAvailabilityRef = useRef({});

  const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const pendingTile = gameState.pending?.tileIndex !== undefined ? boardData[gameState.pending.tileIndex] : null;
  const alivePlayers = useMemo(() => gameState.players.filter((player) => !player.bankrupt), [gameState.players]);
  const currentAssets = useMemo(() => getPlayerAssets(gameState, activePlayer?.playerId), [gameState, activePlayer?.playerId]);
  const getAssetsForPlayer = (playerId) => getPlayerAssets(gameState, playerId);

  useEffect(() => { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState)); }, [gameState]);

  useEffect(() => {
    const handleResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  useEffect(() => {
    const node = boardRef.current;
    if (!node) return undefined;
    const updateRect = () => {
      const rect = node.getBoundingClientRect();
      setBoardRect({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
    };
    updateRect();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateRect) : null;
    observer?.observe(node);
    window.addEventListener('resize', updateRect);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateRect);
    };
  }, []);

  useEffect(() => {
    if (!isPieceAnimating) setDisplayPositions(extractDisplayPositions(gameState.players));
  }, [gameState.players, isPieceAnimating]);

  useEffect(() => () => {
    animationRefs.current.forEach((id) => window.clearTimeout(id));
    moneyBurstTimersRef.current.forEach((id) => window.clearTimeout(id));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const preloadSounds = async () => {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = audioContextRef.current || new AudioCtx();
      if (!audioContextRef.current) audioContextRef.current = ctx;

      const decodeBuffer = (arrayBuffer) => new Promise((resolve, reject) => {
        const copy = arrayBuffer.slice(0);
        const maybePromise = ctx.decodeAudioData(copy, resolve, reject);
        if (maybePromise && typeof maybePromise.then === 'function') maybePromise.then(resolve).catch(reject);
      });

      await Promise.all(Object.entries(SOUND_FILES).map(async ([key, url]) => {
        try {
          const response = await window.fetch(url);
          if (!response.ok) throw new Error(`missing sound: ${url}`);
          const arrayBuffer = await response.arrayBuffer();
          const buffer = await decodeBuffer(arrayBuffer);
          if (cancelled) return;
          soundBuffersRef.current[key] = buffer;
          soundAvailabilityRef.current[key] = true;
        } catch {
          if (!cancelled) soundAvailabilityRef.current[key] = false;
        }
      }));
    };

    preloadSounds();
    return () => {
      cancelled = true;
    };
  }, []);

  const ensureAudioContext = async () => {
    if (typeof window === 'undefined' || prefersReducedMotion) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioContextRef.current) audioContextRef.current = new AudioCtx();
    if (audioContextRef.current.state === 'suspended') {
      try {
        await audioContextRef.current.resume();
      } catch {
        return null;
      }
    }
    return audioContextRef.current;
  };

  const synthTone = (configurations) => {
    const ctx = audioContextRef.current;
    if (!ctx || prefersReducedMotion) return;
    const base = ctx.currentTime;
    configurations.forEach((config, index) => {
      const now = base + (config.delay || 0) + index * (config.gap || 0);
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = config.type || 'triangle';
      oscillator.frequency.setValueAtTime(config.from, now);
      if (config.to) oscillator.frequency.exponentialRampToValueAtTime(config.to, now + config.duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(config.peak ?? 0.04, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + config.duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(now);
      oscillator.stop(now + config.duration + 0.02);
    });
  };

  const playBufferedSound = (key, { volume = 0.2, rate = 1 } = {}) => {
    const ctx = audioContextRef.current;
    const buffer = soundBuffersRef.current[key];
    if (!ctx || !buffer || prefersReducedMotion || ctx.state !== 'running') return false;
    try {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(ctx.currentTime);
      return true;
    } catch {
      return false;
    }
  };

  const playStepTick = () => {
    if (playBufferedSound('tileStep', { volume: 0.18 })) return;
    synthTone([{ from: 860, to: 420, duration: 0.07, peak: 0.035 }]);
  };

  const playDiceRollSound = () => {
    if (playBufferedSound('diceRoll', { volume: 0.24 })) return;
    synthTone([
      { from: 540, to: 240, duration: 0.11, peak: 0.035, type: 'square' },
      { from: 760, to: 300, duration: 0.1, peak: 0.03, type: 'triangle', delay: 0.06 },
      { from: 620, to: 210, duration: 0.1, peak: 0.028, type: 'triangle', delay: 0.13 },
    ]);
  };

  const playBuyPromptSound = () => {
    if (playBufferedSound('buyPrompt', { volume: 0.22 })) return;
    synthTone([
      { from: 520, to: 760, duration: 0.13, peak: 0.032 },
      { from: 760, to: 980, duration: 0.16, peak: 0.03, delay: 0.08 },
    ]);
  };

  const playCardRevealSound = () => {
    if (playBufferedSound('cardReveal', { volume: 0.22 })) return;
    synthTone([
      { from: 420, to: 620, duration: 0.1, peak: 0.024, type: 'triangle' },
      { from: 630, to: 920, duration: 0.14, peak: 0.022, type: 'triangle', delay: 0.06 },
    ]);
  };

  const playMoneySound = (amount) => {
    const preferredKey = amount >= 0 ? 'moneyGain' : 'moneyLoss';
    if (playBufferedSound(preferredKey, { volume: amount >= 0 ? 0.22 : 0.2 })) return;
    if (amount >= 0) {
      synthTone([
        { from: 560, to: 720, duration: 0.12, peak: 0.03 },
        { from: 780, to: 1040, duration: 0.16, peak: 0.028, delay: 0.08 },
      ]);
      return;
    }
    synthTone([
      { from: 520, to: 320, duration: 0.16, peak: 0.03, type: 'sawtooth' },
      { from: 320, to: 190, duration: 0.18, peak: 0.022, type: 'triangle', delay: 0.07 },
    ]);
  };

  const stopAnimations = () => {
    animationRefs.current.forEach((id) => window.clearTimeout(id));
    animationRefs.current = [];
    setSteppedOnTile(null);
    setIsPieceAnimating(false);
    setIsDiceRolling(false);
  };

  const getDeckOriginRect = (deckType) => (deckType === 'chance' ? chanceDeckRef.current : chestDeckRef.current)?.getBoundingClientRect?.() || null;

  const triggerMoneyBursts = (previousState, nextState) => {
    const changes = nextState.players.map((player, index) => {
      const prev = previousState.players[index];
      const delta = player.money - prev.money;
      return delta ? { id: `${player.playerId}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`, amount: delta, tileIndex: player.position } : null;
    }).filter(Boolean);

    if (!changes.length) return;
    setMoneyBursts((current) => [...current, ...changes]);
    const priority = changes.find((change) => change.amount < 0) || changes[0];
    playMoneySound(priority.amount);
    changes.forEach((change) => {
      const timeoutId = window.setTimeout(() => setMoneyBursts((current) => current.filter((entry) => entry.id !== change.id)), 1300);
      moneyBurstTimersRef.current.push(timeoutId);
    });
  };

  const commitGameState = (nextState) => {
    triggerMoneyBursts(gameState, nextState);
    if (!gameState.pending && nextState.pending?.type === 'buy') playBuyPromptSound();
    if (nextState.lastCard && nextState.cardRevealSeq !== gameState.cardRevealSeq) {
      playCardRevealSound();
      setCardReveal({
        seq: nextState.cardRevealSeq,
        card: nextState.lastCard,
        originRect: getDeckOriginRect(nextState.lastCard.deckType),
        lockedUntil: Date.now() + 3000,
      });
    }
    setGameState(nextState);
  };

  const animateMovement = (playerId, path, finalState) => {
    const finalPositions = extractDisplayPositions(finalState.players);
    const playerIndex = finalState.players.findIndex((player) => player.playerId === playerId);
    if (prefersReducedMotion || path.length === 0 || playerIndex === -1) {
      setDisplayPositions(finalPositions);
      setSteppedOnTile(null);
      setIsPieceAnimating(false);
      commitGameState(finalState);
      return;
    }

    setIsPieceAnimating(true);
    const stepDelay = viewport.width < 640 ? 150 : 180;
    path.forEach((tileIndex, stepIndex) => {
      const timeoutId = window.setTimeout(() => {
        playStepTick();
        setDisplayPositions((current) => {
          const next = [...current];
          next[playerIndex] = tileIndex;
          return next;
        });
        setSteppedOnTile(tileIndex);
      }, stepDelay * (stepIndex + 1));
      animationRefs.current.push(timeoutId);
    });

    const finalizeId = window.setTimeout(() => {
      setDisplayPositions(finalPositions);
      setSteppedOnTile(null);
      setIsPieceAnimating(false);
      commitGameState(finalState);
    }, stepDelay * (path.length + 1));
    animationRefs.current.push(finalizeId);
  };

  const handleRollDice = async () => {
    if (isDiceRolling || isPieceAnimating || gameState.pending || gameState.winnerId || gameState.phase !== 'awaitRoll') return;
    await ensureAudioContext();
    stopAnimations();
    setIsDiceRolling(true);
    playDiceRollSound();
    const dice = [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
    const settleDelay = viewport.width < 640 ? 820 : 860;
    const timerId = window.setTimeout(() => {
      setDiceValues(dice);
      setIsDiceRolling(false);
      const outcome = applyRoll(gameState, dice);
      if (outcome.movementPath.length === 0) {
        setDisplayPositions(extractDisplayPositions(outcome.nextState.players));
        commitGameState(outcome.nextState);
        return;
      }
      animateMovement(outcome.rolledPlayerId, outcome.movementPath, outcome.nextState);
    }, settleDelay);
    animationRefs.current.push(timerId);
  };

  const handleEndTurn = async () => {
    await ensureAudioContext();
    commitGameState(endTurn(gameState));
  };

  const handlePrimaryAction = () => {
    if (gameState.phase === 'awaitRoll') {
      handleRollDice();
      return;
    }
    if (gameState.phase === 'awaitEndTurn' && !gameState.pending && !isPieceAnimating && !isDiceRolling) handleEndTurn();
  };

  const handleBuild = (tileIndex, playerId = activePlayer.playerId) => {
    if (playerId !== activePlayer.playerId || !canBuildOnTile(gameState, tileIndex)) return;
    commitGameState(buildOnTile(gameState, tileIndex));
  };

  const handleNewGame = () => {
    stopAnimations();
    const nextState = resetGame(gameState);
    setGameState(nextState);
    setDiceValues(nextState.dice);
    setDisplayPositions(extractDisplayPositions(nextState.players));
    setOpenDrawer(null);
    setCardReveal(null);
    setMoneyBursts([]);
    setTradeOpen(false);
  };

  const handleTileOpen = (tile, rect, tileIndex) => {
    const tileState = gameState.ownership[tileIndex] || { ownerPlayerId: null, houses: 0, hotel: false };
    const owner = gameState.players.find((player) => player.playerId === tileState.ownerPlayerId);
    setActiveTileRect(rect);
    setActiveTile({
      ...tile,
      ownerName: owner ? `بازیکن ${owner.playerId}` : null,
      ownerCoin: owner ? `coin${owner.tokenId}` : null,
      houses: tileState.houses,
      hotel: tileState.hotel,
      price: tile.priceLabel || tile.price,
    });
  };

  const handleTradeConfirm = (proposal) => {
    commitGameState(executeTrade(gameState, proposal));
    setTradeOpen(false);
  };

  const boardSize = useMemo(() => {
    const safeChrome = viewport.width < 768 ? 124 : 112;
    const maxByWidth = viewport.width < 768 ? viewport.width - 14 : viewport.width - 118;
    const maxByHeight = viewport.height - safeChrome;
    return Math.max(300, Math.min(maxByWidth, maxByHeight, 920));
  }, [viewport.width, viewport.height]);

  const drawerButtonGroups = [
    {
      positionClass: 'left-3 md:left-4 top-[calc(env(safe-area-inset-top)+12px)]',
      items: [
        { key: 'players', label: 'بازیکن‌ها', icon: <FaUsers />, badge: alivePlayers.length },
        { key: 'assets', label: 'دارایی‌ها', icon: <FaHouse />, badge: currentAssets.length || null },
      ],
    },
    {
      positionClass: 'right-3 md:right-4 top-[calc(env(safe-area-inset-top)+12px)]',
      items: [
        { key: 'log', label: 'رویدادها', icon: <FaRectangleList /> },
        { key: 'controls', label: 'کنترل', icon: <FaBars /> },
      ],
    },
  ];

  const getBurstStyle = (tileIndex) => {
    const { col, row } = getTilePosition(tileIndex);
    return {
      left: `${((col - 0.5) / 11) * 100}%`,
      top: `${((row - 0.5) / 11) * 100}%`,
    };
  };

  const primaryButtonLabel = gameState.winnerId
    ? `بازیکن ${gameState.winnerId} برنده شد`
    : isDiceRolling
      ? 'در حال پرتاب...'
      : isPieceAnimating
        ? 'در حال حرکت...'
        : gameState.pending
          ? 'منتظر تصمیم خرید'
          : gameState.phase === 'awaitEndTurn'
            ? 'اتمام نوبت'
            : 'پرتاب تاس';

  const controlsMessage = gameState.pending
    ? 'اول خرید یا رد کردن این خانه را مشخص کن.'
    : gameState.phase === 'awaitRoll'
      ? 'برای شروع حرکت، تاس را از روی برد پرتاب کن.'
      : 'اکنون می‌توانی معامله کنی یا نوبت را تمام کنی.';

  const actionDisabled = isDiceRolling || isPieceAnimating || Boolean(gameState.winnerId);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#06101d] text-white selection:bg-cyan-300/20">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(14,165,233,0.18),transparent_20%),radial-gradient(circle_at_80%_85%,rgba(59,130,246,0.10),transparent_24%),linear-gradient(180deg,#050c15_0%,#07121e_55%,#040811_100%)]" />
        <div className="absolute inset-x-0 top-0 h-28 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),transparent)]" />
      </div>

      {drawerButtonGroups.map((group) => (
        <div key={group.positionClass} className={`absolute z-40 flex flex-col gap-2 ${group.positionClass}`}>
          {group.items.map((item) => (
            <IconButton key={item.key} icon={item.icon} label={item.label} badge={item.badge} isActive={openDrawer === item.key} onClick={() => setOpenDrawer((current) => (current === item.key ? null : item.key))} />
          ))}
        </div>
      ))}

      <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-20 flex justify-center px-16 md:px-24">
        <div className="w-[min(720px,100%)] rounded-[28px] border border-white/10 bg-slate-950/52 px-4 py-3 shadow-[0_18px_50px_rgba(2,6,23,0.45)] backdrop-blur-xl" dir="rtl">
          <div className="flex items-center justify-between gap-3 max-sm:flex-wrap">
            <div className="flex min-w-0 items-center gap-3">
              <img src={activePlayer.img} alt={activePlayer.name} className="h-12 w-12 rounded-2xl border border-white/70 object-cover shadow-md" />
              <div className="min-w-0">
                <div className="text-sm font-black text-white">بازیکن {activePlayer.playerId}</div>
                <div className="mt-1 truncate text-xs text-white/65">{activePlayer.inJail ? 'در زندان' : gameState.lastAction}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-white/75 max-sm:w-full max-sm:justify-between">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2"><MoneyText amount={activePlayer.money} /></div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">ملک {activePlayer.propertyIds.length}</div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">{gameState.phase === 'awaitRoll' ? 'آماده پرتاب' : 'بعد از حرکت'}</div>
            </div>
          </div>
        </div>
      </div>

      <main className="relative z-10 flex h-full items-center justify-center px-2 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-[calc(env(safe-area-inset-top)+82px)] md:px-4 md:pt-[calc(env(safe-area-inset-top)+88px)]">
        <div className="relative flex items-center justify-center">
          <div
            ref={boardRef}
            className="relative grid rounded-[30px] bg-[#0a619b] p-[4px] shadow-[0_30px_110px_rgba(2,6,23,0.58)] md:rounded-[36px] md:p-2"
            style={{
              width: boardSize,
              height: boardSize,
              gridTemplateColumns: 'repeat(11, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(11, minmax(0, 1fr))',
              gap: viewport.width < 640 ? 2 : 4,
            }}
          >
            <div className="col-start-2 col-end-11 row-start-2 row-end-11 relative overflow-hidden rounded-[22px] border border-slate-900/20 bg-[radial-gradient(ellipse_at_center,#18263f_0%,#0b132b_62%,#050a1f_100%)] shadow-inner md:rounded-[28px]">
              <div className="absolute left-[8%] top-[10%] z-10"><CenterDeck ref={chanceDeckRef} type="chance" /></div>
              <div className="absolute bottom-[28%] right-[8%] z-10"><CenterDeck ref={chestDeckRef} type="chest" /></div>

              {moneyBursts.map((burst) => (
                <div key={burst.id} className={`pointer-events-none absolute z-30 text-sm font-black md:text-base ${burst.amount > 0 ? 'text-emerald-300' : 'text-rose-300'} animate-money-burst`} style={{ ...getBurstStyle(burst.tileIndex), transform: 'translate(-50%, -50%)' }}>
                  {formatBurstAmount(burst.amount)}
                </div>
              ))}

              <div className="absolute bottom-[8%] left-1/2 z-20 flex w-[min(52%,310px)] -translate-x-1/2 flex-col items-center rounded-[28px] border border-white/15 bg-slate-950/60 px-4 py-4 shadow-[0_24px_60px_rgba(2,6,23,0.45)] backdrop-blur-xl md:px-5">
                <div className="text-[11px] font-black tracking-[0.28em] text-white/40">TURN {gameState.turnNumber}</div>
                <div className="mt-2 flex items-center gap-3 md:gap-4">
                  <Dice3D value={diceValues[0]} rolling={isDiceRolling} size={viewport.width < 640 ? 50 : 66} />
                  <Dice3D value={diceValues[1]} rolling={isDiceRolling} size={viewport.width < 640 ? 50 : 66} />
                </div>
                <div className="mt-3 text-center text-[13px] font-bold text-white/75">{diceValues[0]} + {diceValues[1]}</div>
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  disabled={actionDisabled || Boolean(gameState.pending)}
                  className={`mt-4 w-full rounded-2xl border-4 border-white px-4 py-3 text-sm font-black shadow-lg transition md:text-base ${actionDisabled || gameState.pending ? 'cursor-not-allowed bg-white/55 text-slate-800/70' : 'bg-emerald-500 text-white active:scale-[0.985]'}`}
                >
                  {primaryButtonLabel}
                </button>
              </div>

              <PendingPrompt pendingTile={pendingTile} currentPlayer={activePlayer} onBuy={() => commitGameState(buyPendingProperty(gameState))} onSkip={() => commitGameState(skipPendingProperty(gameState))} />
            </div>

            {boardData.map((tile, index) => {
              const tilePlayers = gameState.players.filter((player, playerIndex) => !player.bankrupt && displayPositions[playerIndex] === index);
              const tileState = gameState.ownership[index] || { ownerPlayerId: null, houses: 0, hotel: false };
              const ownerPlayer = gameState.players.find((player) => player.playerId === tileState.ownerPlayerId);
              return <BoardTile key={index} tile={tile} index={index} playersOnTile={tilePlayers} ownerPlayer={ownerPlayer} houses={tileState.houses} hotel={tileState.hotel} isStepped={steppedOnTile === index} onClick={handleTileOpen} />;
            })}
          </div>
        </div>
      </main>

      <DrawerPanel title={drawerLabels.players} open={openDrawer === 'players'} onClose={() => setOpenDrawer(null)} position="left">
        <div className="space-y-3">{gameState.players.map((player) => <PlayerSummaryCard key={player.playerId} player={player} isCurrent={player.playerId === activePlayer.playerId} />)}</div>
      </DrawerPanel>

      <DrawerPanel title={drawerLabels.assets} open={openDrawer === 'assets'} onClose={() => setOpenDrawer(null)} position="left">
        <AssetsAccordion players={gameState.players} getAssetsForPlayer={getAssetsForPlayer} onBuild={handleBuild} activePlayerId={activePlayer.playerId} />
      </DrawerPanel>

      <DrawerPanel title={drawerLabels.log} open={openDrawer === 'log'} onClose={() => setOpenDrawer(null)} position="right">
        <EventLog entries={gameState.log} players={gameState.players} />
      </DrawerPanel>

      <DrawerPanel title={drawerLabels.controls} open={openDrawer === 'controls'} onClose={() => setOpenDrawer(null)} position="right">
        <div className="space-y-3" dir="rtl">
          <div className="rounded-[22px] border border-white/10 bg-white/5 p-4 text-sm leading-7 text-white/75">
            <div>بازیکن فعلی: <span className="font-black text-white">{activePlayer.playerId}</span></div>
            <div>پول: <MoneyText amount={activePlayer.money} /></div>
            <div>عدد آخر: <span className="font-black text-white">{diceValues[0]} + {diceValues[1]}</span></div>
            <div className="mt-2 text-xs text-white/55">{controlsMessage}</div>
          </div>

          <button type="button" onClick={() => setTradeOpen(true)} disabled={!canStartTrade(gameState) || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${canStartTrade(gameState) && !actionDisabled ? 'bg-cyan-300 text-slate-950 active:scale-[0.99]' : 'cursor-not-allowed bg-white/10 text-white/35'}`}>
            <FaHandshake />معامله
          </button>

          <button type="button" onClick={handleEndTurn} disabled={gameState.phase !== 'awaitEndTurn' || Boolean(gameState.pending) || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${gameState.phase === 'awaitEndTurn' && !gameState.pending && !actionDisabled ? 'bg-emerald-400 text-slate-950 active:scale-[0.99]' : 'cursor-not-allowed bg-white/10 text-white/35'}`}>
            اتمام نوبت
          </button>

          <button type="button" onClick={handleNewGame} className="flex w-full items-center justify-center gap-2 rounded-[22px] border border-white/10 bg-white/5 px-4 py-4 text-sm font-black text-white transition active:scale-[0.99]">
            <FaRotateRight />بازی جدید
          </button>
        </div>
      </DrawerPanel>

      <TradeModal isOpen={tradeOpen} activePlayer={activePlayer} players={gameState.players} getAssetsForPlayer={getAssetsForPlayer} onClose={() => setTradeOpen(false)} onConfirm={handleTradeConfirm} />
      <CardRevealModal card={cardReveal?.card || null} isOpen={Boolean(cardReveal)} onClose={() => setCardReveal(null)} originRect={cardReveal?.originRect || null} boardRect={boardRect} lockedUntil={cardReveal?.lockedUntil || 0} />
      <ModalTileInfo key={activeTile ? `${activeTile.type}-${activeTile.name}` : 'tile-empty'} tile={activeTile} isOpen={Boolean(activeTile)} onClose={() => { setActiveTile(null); setActiveTileRect(null); }} originRect={activeTileRect} boardRect={boardRect} />
    </div>
  );
}
