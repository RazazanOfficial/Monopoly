import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { FaBars, FaChevronDown, FaChevronUp, FaCoins, FaGift, FaHandshake, FaHouse, FaQuestion, FaRectangleList, FaRotateRight, FaUsers, FaXmark } from 'react-icons/fa6';
import { boardData, formatMoney, getTilePosition } from './components/constants';
import BoardTile from './components/BoardTile';
import CardRevealModal from './components/CardRevealModal';
import Dice3D from './components/Dice3D';
import ModalTileInfo from './components/ModalTileInfo';
import { applyRoll, buildOnTile, buyPendingProperty, canBuildOnTile, canStartTrade, createInitialGameState, endTurn, executeTrade, finalizeAuction, getPlayerAssets, hydrateSavedState, payJailBail, resetGame, resolvePendingCard, skipPendingProperty, startPendingPropertyAuction, submitAuctionBid, withdrawFromAuction } from './game/engine.js';
import { getTokenTheme } from './game/tokens.js';

const STORAGE_KEY = 'monopoly-web-local-v5';
const drawerLabels = { players: 'بازیکن‌ها', assets: 'دارایی‌ها', log: 'رویدادها', controls: 'کنترل بازی' };
const SOUND_FILES = {
  diceRoll: '/sounds/dice-roll.mp3',
  diceDouble: '/sounds/dice-double.mp3',
  tileStep: '/sounds/tile-step.mp3',
  buyPrompt: '/sounds/buy-prompt.mp3',
  cardReveal: '/sounds/card-reveal.mp3',
  moneyGain: '/sounds/money-gain.mp3',
  moneyLoss: '/sounds/money-loss.mp3',
  jailHit: '/sounds/jail-hit.mp3',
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

const isLightHex = (hex) => {
  const safe = (hex || '#111827').replace('#', '');
  const normalized = safe.length === 3 ? safe.split('').map((char) => char + char).join('') : safe;
  const bigint = parseInt(normalized, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.6;
};

const getReadableTokenTextColor = (theme) => (isLightHex(theme?.bg) ? '#0f172a' : '#ffffff');
const getMoneyHighlightClass = (amount, useDarkText) => {
  if (amount == null) return useDarkText ? 'text-slate-950' : 'text-white';
  if (amount >= 0) return useDarkText ? 'text-emerald-800' : 'text-emerald-300';
  return useDarkText ? 'text-rose-800' : 'text-rose-300';
};

const getPendingRows = (tile) => {
  if (!tile) return [];
  if (tile.type === 'property') {
    return [
      { label: 'اجاره پایه', value: tile.rentTable?.[0] },
      { label: 'اجاره با ست', value: tile.rentTable?.[0] ? tile.rentTable[0] * 2 : null },
      { label: 'خانه ۱', value: tile.rentTable?.[1] },
      { label: 'خانه ۲', value: tile.rentTable?.[2] },
      { label: 'خانه ۳', value: tile.rentTable?.[3] },
      { label: 'هتل', value: tile.rentTable?.[4] },
      { type: 'divider', label: 'درآمد مالک' },
      { label: 'سود هر خانه', value: tile.houseProfit, money: true },
      { label: 'سود هر هتل', value: tile.hotelProfit, money: true },
    ];
  }
  if (tile.type === 'railroad') {
    return [
      { label: '۱ ایستگاه', value: tile.rentTable?.[0] },
      { label: '۲ ایستگاه', value: tile.rentTable?.[1] },
      { label: '۳ ایستگاه', value: tile.rentTable?.[2] },
      { label: '۴ ایستگاه', value: tile.rentTable?.[3] },
    ];
  }
  if (tile.type === 'utility') {
    return [
      { label: '۱ شرکت خدماتی', value: '۴× عدد تاس' },
      { label: '۲ شرکت خدماتی', value: '۱۰× عدد تاس' },
    ];
  }
  return [];
};

const hexToRgba = (hex, alpha) => {
  const safe = (hex || '#111827').replace('#', '');
  const normalized = safe.length === 3 ? safe.split('').map((char) => char + char).join('') : safe;
  const bigint = parseInt(normalized, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};


const LOG_TONE_STYLES = {
  payment: { background: 'linear-gradient(180deg,#7f1d1d 0%,#450a0a 100%)', borderColor: 'rgba(248,113,113,0.55)', color: '#ffffff', useDarkText: false },
  purchase: { background: 'linear-gradient(180deg,#065f46 0%,#022c22 100%)', borderColor: 'rgba(52,211,153,0.55)', color: '#ffffff', useDarkText: false },
  success: { background: 'linear-gradient(180deg,#166534 0%,#052e16 100%)', borderColor: 'rgba(74,222,128,0.55)', color: '#ffffff', useDarkText: false },
  warning: { background: 'linear-gradient(180deg,#b45309 0%,#78350f 100%)', borderColor: 'rgba(251,191,36,0.5)', color: '#ffffff', useDarkText: false },
  jail: { background: 'linear-gradient(180deg,#92400e 0%,#78350f 100%)', borderColor: 'rgba(251,191,36,0.42)', color: '#ffffff', useDarkText: false },
  notice: { background: 'linear-gradient(180deg,#334155 0%,#0f172a 100%)', borderColor: 'rgba(148,163,184,0.4)', color: '#ffffff', useDarkText: false },
  neutral: { background: 'linear-gradient(180deg,#334155 0%,#0f172a 100%)', borderColor: 'rgba(148,163,184,0.4)', color: '#ffffff', useDarkText: false },
  info: { background: 'linear-gradient(180deg,#334155 0%,#0f172a 100%)', borderColor: 'rgba(148,163,184,0.4)', color: '#ffffff', useDarkText: false },
  auction: { background: 'linear-gradient(180deg,#581c87 0%,#2e1065 100%)', borderColor: 'rgba(216,180,254,0.45)', color: '#ffffff', useDarkText: false },
  trade: { background: 'linear-gradient(180deg,#0f766e 0%,#134e4a 100%)', borderColor: 'rgba(94,234,212,0.45)', color: '#ffffff', useDarkText: false },
  danger: { background: 'linear-gradient(180deg,#9f1239 0%,#500724 100%)', borderColor: 'rgba(251,113,133,0.45)', color: '#ffffff', useDarkText: false },
};

const getLogToneStyle = (tone) => LOG_TONE_STYLES[tone] || LOG_TONE_STYLES.neutral;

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
      <div className="pointer-events-auto flex h-full flex-col overflow-hidden rounded-[28px] border border-slate-700 bg-[linear-gradient(180deg,#0e1827_0%,#0a1220_52%,#09111d_100%)] shadow-[0_26px_90px_rgba(2,6,23,0.66)] bg-slate-800">
        <div className="flex items-center justify-between gap-3 border-b border-slate-700/90b bg-slate-800 px-4 py-3" dir="rtl">
          <div className="text-sm font-black text-white">{title}</div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-slate-400 bg-slate-900 text-white transition active:scale-95" aria-label="بستن پنل"><FaXmark /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-slate-800 p-4 no-scrollbar">{children}</div>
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
  const textColor = getReadableTokenTextColor(theme);
  return (
    <div
      dir="rtl"
      className="rounded-[22px] border p-3 shadow-[0_10px_30px_rgba(2,6,23,0.24)]"
      style={{
        background: `linear-gradient(145deg, ${theme.strong} 0%, ${theme.bg} 58%, ${theme.accent} 100%)`,
        borderColor: isCurrent ? hexToRgba(theme.bg, 0.95) : hexToRgba(theme.bg, 0.72),
        color: textColor,
      }}
    >
      <div className="flex items-center gap-3">
        <img src={player.img} alt={player.name} className="h-12 w-12 rounded-2xl border border-white/65 object-cover shadow-md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-black">
            <span>بازیکن {player.playerId}</span>
            {player.bankrupt ? <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px]">ورشکسته</span> : null}
            {player.inJail ? <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px]">زندان</span> : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-bold" style={{ color: hexToRgba(textColor === '#ffffff' ? '#ffffff' : '#0f172a', 0.84) }}>
            <MoneyText amount={player.money} /><span>•</span><span>{player.propertyIds.length} ملک</span><span>•</span><span>خانه {player.position}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AssetsAccordion({ players, getAssetsForPlayer, onBuild, activePlayerId }) {
  const [openIds, setOpenIds] = useState([]);

  useEffect(() => {
    setOpenIds((current) => current.filter((playerId) => players.some((player) => player.playerId === playerId)));
  }, [players]);

  const toggleOpen = (playerId) => {
    setOpenIds((current) => (current.includes(playerId) ? current.filter((id) => id !== playerId) : [...current, playerId]));
  };

  return (
    <div className="space-y-3" dir="rtl">
      {players.map((player) => {
        const theme = player.theme || getTokenTheme(player.tokenId);
        const textColor = getReadableTokenTextColor(theme);
        const assets = getAssetsForPlayer(player.playerId);
        const isOpen = openIds.includes(player.playerId);
        return (
          <div key={player.playerId} className="overflow-hidden rounded-[24px] border border-slate-700 bg-[#0b1422]">
            <button
              type="button"
              onClick={() => toggleOpen(player.playerId)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right"
              style={{ background: `linear-gradient(140deg, ${theme.strong} 0%, ${theme.bg} 100%)`, color: textColor }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black">بازیکن {player.playerId}</div>
                <div className="mt-1 text-xs font-bold opacity-90">{assets.length} دارایی</div>
              </div>
              <div className="flex items-center gap-3">
                <div className={`text-sm font-black ${player.money >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{formatMoney(player.money)}</div>
                {isOpen ? <FaChevronUp /> : <FaChevronDown />}
              </div>
            </button>
            {isOpen ? (
              <div className="space-y-3 bg-[linear-gradient(180deg,#0b1422_0%,#08111d_100%)] p-3">
                {assets.length === 0 ? <div className="rounded-[20px] border border-dashed border-slate-600 bg-slate-900 p-4 text-sm text-slate-300">هنوز ملکی ثبت نشده است.</div> : assets.map((asset) => (
                  <div key={asset.tileIndex} className="rounded-[20px] border border-slate-700 bg-slate-900 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="whitespace-pre-line text-sm font-black text-white">{asset.name}</div>
                        <div className="mt-1 text-xs text-slate-300">اجاره: {formatMoney(asset.currentRent)} • ساخت: {formatMoney(asset.houseCost)}</div>
                        <div className="mt-1 text-xs text-slate-400">{asset.hotel ? 'هتل ساخته شده' : `${asset.houses} خانه`}</div>
                      </div>
                      {asset.type === 'property' ? (
                        <button
                          type="button"
                          onClick={() => onBuild(asset.tileIndex, player.playerId)}
                          disabled={!asset.canBuild || player.playerId !== activePlayerId}
                          className={`rounded-2xl px-3 py-2 text-xs font-black transition ${asset.canBuild ? 'bg-emerald-400 text-slate-950 active:scale-[0.98]' : 'cursor-not-allowed bg-slate-800 text-slate-500'}`}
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

function HighlightedLogText({ entry, useDarkText = false }) {
  const parts = entry.text.split(/(\$?\d+\$?)/g);
  const amountColor = getMoneyHighlightClass(entry.moneyDelta, useDarkText);
  return (
    <span>
      {parts.map((part, index) => {
        if (/^\$?\d+\$?$/.test(part)) return <span key={`${entry.id}-${index}`} className={`font-black ${amountColor}`}>{part}</span>;
        return <span key={`${entry.id}-${index}`}>{part}</span>;
      })}
    </span>
  );
}

function EventLog({ entries, players }) {
  const playerMap = useMemo(() => Object.fromEntries(players.map((player) => [player.playerId, player])), [players]);
  return (
    <div className="h-full space-y-2 overflow-y-auto pl-1 pr-1" dir="rtl">
      {entries.map((entry) => {
        const sourcePlayer = entry.playerId ? playerMap[entry.playerId] : null;
        const targetPlayer = entry.targetPlayerId ? playerMap[entry.targetPlayerId] : null;
        const surface = getLogToneStyle(entry.tone);
        return (
          <div key={entry.id} className="rounded-[18px] border px-3 py-2 text-sm font-bold leading-6 shadow-[0_8px_22px_rgba(2,6,23,0.22)]" style={{ background: surface.background, borderColor: surface.borderColor, color: surface.color }}>
            <div className="flex items-center justify-between gap-2 text-[11px] font-black opacity-80">
              <div className="flex flex-wrap items-center gap-2">
                {sourcePlayer ? <span>بازیکن {sourcePlayer.playerId}</span> : <span>رویداد بازی</span>}
                {targetPlayer ? <span>→ بازیکن {targetPlayer.playerId}</span> : null}
                {entry.reason ? <span className="rounded-full bg-black/20 px-2 py-0.5">{entry.reason}</span> : null}
              </div>
            </div>
            <div className="mt-1">
              <HighlightedLogText entry={entry} useDarkText={surface.useDarkText} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PendingPrompt({ pendingTile, currentPlayer, onBuy, onSkip, onAuction, boardRect }) {
  if (!pendingTile || !currentPlayer) return null;
  return (
    <ModalTileInfo
      tile={pendingTile}
      isOpen={true}
      onClose={null}
      originRect={null}
      boardRect={boardRect}
      mode="pending"
      subtitle={`فرصت خرید برای بازیکن ${currentPlayer.playerId}`}
      note="این ملک را می‌توانی بخری، از آن بگذری، یا وارد مزایده‌ی عمومی کنی."
      actions={[
        { key: 'buy', label: 'خرید ملک', onClick: onBuy, variant: 'success' },
        { key: 'skip', label: 'رد کردن', onClick: onSkip, variant: 'neutral' },
        { key: 'auction', label: 'شروع مزایده', onClick: onAuction, variant: 'warning' },
      ]}
    />
  );
}

function AuctionModal({ pendingAuction, players, nowMs, onBid, onWithdraw }) {
  const [bidInputs, setBidInputs] = useState({});

  useEffect(() => {
    if (!pendingAuction) return;
    const nextMinimum = (pendingAuction.highestBidderId ? pendingAuction.currentBid + 1 : pendingAuction.openingBid) || 1;
    setBidInputs((current) => {
      const next = { ...current };
      players.forEach((player) => {
        if (player.bankrupt) return;
        if (pendingAuction.withdrawnPlayerIds?.includes(player.playerId)) {
          next[player.playerId] = '';
          return;
        }
        const currentValue = Number(next[player.playerId] || 0);
        if (!currentValue || currentValue <= pendingAuction.currentBid) next[player.playerId] = String(nextMinimum);
      });
      return next;
    });
  }, [pendingAuction?.currentBid, pendingAuction?.highestBidderId, pendingAuction?.openingBid, pendingAuction?.withdrawnPlayerIds?.join('|'), players]);

  if (!pendingAuction) return null;
  const tile = boardData[pendingAuction.tileIndex];
  const remainingMs = Math.max(0, pendingAuction.endsAt - nowMs);
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const minimumBid = pendingAuction.highestBidderId ? pendingAuction.currentBid + 1 : pendingAuction.openingBid;
  const eligiblePlayers = players.filter((player) => pendingAuction.eligiblePlayerIds.includes(player.playerId));

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-slate-950/70 px-4" dir="rtl">
      <div className="w-[min(96vw,860px)] overflow-hidden rounded-[34px] border border-slate-700 bg-[linear-gradient(180deg,#101927_0%,#0b1320_100%)] shadow-[0_26px_80px_rgba(2,6,23,0.72)]">
        <div className={`border-b-4 px-5 py-4 ${tile.style?.stripe || 'bg-slate-700'} ${tile.style?.text || 'text-slate-900'} ${tile.style?.border || 'border-slate-900'}`}>
          <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start">
            <div>
              <div className="text-xs font-black opacity-80">مزایده عمومی</div>
              <div className="mt-1 whitespace-pre-line text-[28px] leading-none font-black">{tile.name}</div>
              <div className="mt-2 text-sm font-bold opacity-85">شروع از {formatMoney(pendingAuction.openingBid)} • هر پیشنهاد تازه، تایمر را دوباره روی {Math.round((pendingAuction.durationMs || 12000) / 1000)} ثانیه می‌گذارد.</div>
            </div>
            <div className="rounded-[22px] border border-black/15 bg-white/70 px-4 py-3 text-center text-slate-950">
              <div className="text-[11px] font-black opacity-70">زمان باقی‌مانده</div>
              <div className="mt-1 text-[28px] font-black leading-none">{secondsLeft}</div>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-[22px] border border-slate-700 bg-slate-900/80 p-4 text-sm leading-7 text-slate-200">
            <div>کمترین پیشنهاد فعلی: <span className="font-black text-amber-300">{formatMoney(minimumBid)}</span></div>
            <div>پیشنهاد برتر: {pendingAuction.highestBidderId ? <span className="font-black text-emerald-300">بازیکن {pendingAuction.highestBidderId} با {formatMoney(pendingAuction.currentBid)}</span> : <span className="font-black text-white">هنوز پیشنهادی ثبت نشده است</span>}</div>
            <div className="mt-1 text-xs text-slate-400">هر بازیکن می‌تواند پیشنهاد جدید بدهد یا عقب‌نشینی کند. پیشنهاد پایین‌تر از قیمت فعلی پذیرفته نمی‌شود.</div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {eligiblePlayers.map((player) => {
              const withdrawn = pendingAuction.withdrawnPlayerIds?.includes(player.playerId);
              const isLeader = pendingAuction.highestBidderId === player.playerId;
              const theme = player.theme || getTokenTheme(player.tokenId);
              const readable = getReadableTokenTextColor(theme);
              const suggested = bidInputs[player.playerId] ?? String(minimumBid);
              const numericBid = Number(suggested) || 0;
              const insufficient = numericBid > player.money || player.money < minimumBid;
              return (
                <div key={player.playerId} className="rounded-[24px] border p-4 shadow-[0_12px_34px_rgba(2,6,23,0.3)]" style={{ background: `linear-gradient(145deg, ${theme.strong} 0%, ${theme.bg} 58%, ${theme.accent} 100%)`, borderColor: hexToRgba(theme.bg, 0.95), color: readable }}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-black">بازیکن {player.playerId}</div>
                      <div className="mt-1 text-xs font-bold opacity-85">موجودی: {formatMoney(player.money)}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-black">
                      {isLeader ? <span className="rounded-full bg-black/25 px-2.5 py-1">پیشتاز</span> : null}
                      {withdrawn ? <span className="rounded-full bg-black/25 px-2.5 py-1">عقب‌نشینی کرده</span> : null}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                    <input
                      value={suggested}
                      onChange={(event) => setBidInputs((current) => ({ ...current, [player.playerId]: event.target.value.replace(/[^\d]/g, '') }))}
                      disabled={withdrawn || player.bankrupt}
                      className="w-full rounded-2xl border border-black/15 bg-white/80 px-4 py-3 text-sm font-black text-slate-950 outline-none disabled:cursor-not-allowed disabled:bg-white/40"
                      placeholder={String(minimumBid)}
                    />
                    <button
                      type="button"
                      onClick={() => onBid(player.playerId, Number(suggested) || 0)}
                      disabled={withdrawn || insufficient || player.bankrupt}
                      className={`rounded-2xl px-4 py-3 text-sm font-black transition ${withdrawn || insufficient || player.bankrupt ? 'cursor-not-allowed bg-white/45 text-slate-700/60' : 'bg-slate-950 text-white active:scale-[0.985]'}`}
                    >
                      ثبت پیشنهاد
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="text-xs font-bold opacity-85">{withdrawn ? 'دیگر در این مزایده شرکت نمی‌کند.' : insufficient ? 'برای این قیمت پول کافی ندارد.' : `پیشنهاد بعدی از ${formatMoney(minimumBid)} به بالا`}</div>
                    <button
                      type="button"
                      onClick={() => onWithdraw(player.playerId)}
                      disabled={withdrawn || player.bankrupt}
                      className={`rounded-2xl border px-3 py-2 text-xs font-black transition ${withdrawn || player.bankrupt ? 'cursor-not-allowed border-black/10 bg-white/35 text-slate-700/60' : 'border-black/15 bg-white/70 text-slate-950 active:scale-[0.985]'}`}
                    >
                      عقب‌نشینی
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

const CenterDeck = forwardRef(function CenterDeck({ type }, ref) {
  const isChance = type === 'chance';
  const Icon = isChance ? FaQuestion : FaGift;
  const palette = isChance
    ? {
        card: 'from-[#fff4c9] via-[#ffe79c] to-[#f7d46e] border-[#b7791f] text-[#6b3e07]',
        chip: 'bg-[#facc15] text-[#5b3a00]',
        woodShadow: 'shadow-[0_18px_32px_rgba(120,53,15,0.30)]',
      }
    : {
        card: 'from-[#dff6ff] via-[#bae8ff] to-[#7dd3fc] border-[#0369a1] text-[#0c4a6e]',
        chip: 'bg-[#38bdf8] text-[#083344]',
        woodShadow: 'shadow-[0_18px_32px_rgba(12,74,110,0.24)]',
      };

  return (
    <div ref={ref} className={`relative h-[24%] w-[30%] min-h-[106px] min-w-[124px] ${palette.woodShadow}`}>
      <div className="absolute inset-0 rounded-[26px] border-[3px] border-[#5f3b20] bg-[linear-gradient(135deg,#8c6239_0%,#71492b_42%,#9a6b45_100%)]" />
      <div className="absolute inset-[8px] rounded-[20px] border-2 border-[#4b2e18] bg-[linear-gradient(180deg,rgba(46,28,16,0.24),rgba(28,18,10,0.08))]" />

      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className={`absolute left-1/2 top-1/2 h-[68%] w-[66%] rounded-[18px] border-2 bg-gradient-to-br ${palette.card}`}
          style={{
            transform: `translate(-50%, -50%) translate(${index * 6}px, ${index * 3}px) rotate(${index === 0 ? -8 : index === 1 ? -2 : 5}deg)`,
            opacity: index === 2 ? 1 : 0.72,
            boxShadow: '0 6px 14px rgba(15,23,42,0.18)',
          }}
        />
      ))}

      <div className="absolute inset-0 flex items-center justify-center">
        <div className={`relative z-10 flex h-[66%] w-[62%] flex-col items-center justify-center rounded-[18px] border-2 bg-gradient-to-br ${palette.card} text-center`}>
          <div className="grid h-9 w-9 place-items-center rounded-2xl border border-black/10 bg-white/70 text-base shadow-sm"><Icon /></div>
          <div className={`mt-2 rounded-full px-2.5 py-1 text-[10px] font-black ${palette.chip}`}>{isChance ? 'کارت شانس' : 'کارت صندوق'}</div>
          <div className="mt-1 text-[clamp(9px,1.1cqmin,11px)] font-bold opacity-80">Deck Box</div>
        </div>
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
  const [isDiceSequenceActive, setIsDiceSequenceActive] = useState(false);
  const [isPieceAnimating, setIsPieceAnimating] = useState(false);
  const [steppedOnTile, setSteppedOnTile] = useState(null);
  const [activeTile, setActiveTile] = useState(null);
  const [activeTileRect, setActiveTileRect] = useState(null);
  const [boardRect, setBoardRect] = useState(null);
  const [openDrawer, setOpenDrawer] = useState(null);
  const [viewport, setViewport] = useState(() => ({ width: typeof window !== 'undefined' ? window.innerWidth : 1280, height: typeof window !== 'undefined' ? window.innerHeight : 820 }));
  const [cardReveal, setCardReveal] = useState(null);
  const [moneyBursts, setMoneyBursts] = useState([]);
  const [statusBursts, setStatusBursts] = useState([]);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [auctionNow, setAuctionNow] = useState(() => Date.now());

  const boardRef = useRef(null);
  const chanceDeckRef = useRef(null);
  const chestDeckRef = useRef(null);
  const animationRefs = useRef([]);
  const moneyBurstTimersRef = useRef([]);
  const statusBurstTimersRef = useRef([]);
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
    statusBurstTimersRef.current.forEach((id) => window.clearTimeout(id));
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

  useEffect(() => {
    if (gameState.pending?.type !== 'auction') return undefined;
    setAuctionNow(Date.now());
    const tickerId = window.setInterval(() => setAuctionNow(Date.now()), 250);
    const remaining = Math.max(0, gameState.pending.endsAt - Date.now());
    const timeoutId = window.setTimeout(() => {
      commitGameState(finalizeAuction(gameState));
    }, remaining + 20);
    return () => {
      window.clearInterval(tickerId);
      window.clearTimeout(timeoutId);
    };
  }, [gameState, gameState.pending?.type, gameState.pending?.endsAt]);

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

  const playDoubleSound = () => {
    if (playBufferedSound('diceDouble', { volume: 0.23 })) return;
    synthTone([
      { from: 820, to: 1180, duration: 0.12, peak: 0.03, type: 'triangle' },
      { from: 980, to: 1420, duration: 0.15, peak: 0.026, type: 'triangle', delay: 0.08 },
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

  const playJailSound = () => {
    if (playBufferedSound('jailHit', { volume: 0.24 })) return;
    synthTone([
      { from: 280, to: 180, duration: 0.11, peak: 0.04, type: 'square' },
      { from: 160, to: 120, duration: 0.13, peak: 0.028, type: 'triangle', delay: 0.06 },
    ]);
  };

  const stopAnimations = () => {
    animationRefs.current.forEach((id) => window.clearTimeout(id));
    animationRefs.current = [];
    setSteppedOnTile(null);
    setIsPieceAnimating(false);
    setIsDiceRolling(false);
    setIsDiceSequenceActive(false);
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
      const timeoutId = window.setTimeout(() => setMoneyBursts((current) => current.filter((entry) => entry.id !== change.id)), 2150);
      moneyBurstTimersRef.current.push(timeoutId);
    });
  };

  const triggerStatusBurst = (label, tone = 'notice') => {
    const burst = { id: `${label}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`, label, tone };
    setStatusBursts((current) => [...current, burst]);
    const timeoutId = window.setTimeout(() => setStatusBursts((current) => current.filter((entry) => entry.id !== burst.id)), 2250);
    statusBurstTimersRef.current.push(timeoutId);
  };

  const commitGameState = (nextState) => {
    triggerMoneyBursts(gameState, nextState);
    const newlyJailed = nextState.players.find((player, index) => player.inJail && !gameState.players[index]?.inJail);
    if (newlyJailed) {
      playJailSound();
      triggerStatusBurst(`بازیکن ${newlyJailed.playerId} زندانی شد`, 'jail');
    }
    if (nextState.pending?.type === 'buy' && gameState.pending?.type !== 'buy') playBuyPromptSound();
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
    const stepDelay = viewport.width < 640 ? 212 : 236;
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
    if (isDiceSequenceActive || isPieceAnimating || gameState.pending || gameState.winnerId || gameState.phase !== 'awaitRoll') return;
    await ensureAudioContext();
    stopAnimations();
    setIsDiceRolling(true);
    setIsDiceSequenceActive(true);
    playDiceRollSound();
    const dice = [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
    const rollSpinDelay = viewport.width < 640 ? 940 : 980;
    const settleDelay = viewport.width < 640 ? 1120 : 1180;
    const pauseBeforeMove = 200;

    const revealId = window.setTimeout(() => {
      setDiceValues(dice);
      setIsDiceRolling(false);
    }, rollSpinDelay);

    const resolveId = window.setTimeout(() => {
      setIsDiceSequenceActive(false);
      const outcome = applyRoll(gameState, dice);
      if (dice[0] === dice[1]) {
        playDoubleSound();
        triggerStatusBurst('جفت تاس!', 'success');
      }
      if (outcome.movementPath.length === 0) {
        setDisplayPositions(extractDisplayPositions(outcome.nextState.players));
        commitGameState(outcome.nextState);
        return;
      }
      animateMovement(outcome.rolledPlayerId, outcome.movementPath, outcome.nextState);
    }, rollSpinDelay + settleDelay + pauseBeforeMove);

    animationRefs.current.push(revealId, resolveId);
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
    if (gameState.phase === 'awaitEndTurn' && !gameState.pending && !isPieceAnimating && !isDiceSequenceActive) handleEndTurn();
  };

  const handlePayJailBail = () => {
    commitGameState(payJailBail(gameState));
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

  const handleAuctionBid = (playerId, amount) => {
    commitGameState(submitAuctionBid(gameState, playerId, amount));
  };

  const handleAuctionWithdraw = (playerId) => {
    commitGameState(withdrawFromAuction(gameState, playerId));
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
    : isDiceSequenceActive
      ? 'در حال پرتاب...'
      : isPieceAnimating
        ? 'در حال حرکت...'
        : gameState.pending?.type === 'auction'
          ? 'مزایده در جریان'
          : gameState.pending?.type === 'card'
            ? 'کارت رویداد باز است'
            : gameState.pending
              ? 'منتظر تصمیم خرید'
              : gameState.phase === 'awaitEndTurn'
                ? 'اتمام نوبت'
                : activePlayer.inJail
                  ? 'تلاش برای جفت'
                  : 'پرتاب تاس';

  const handleCardRevealClose = () => {
    setCardReveal(null);
    if (gameState.pending?.type !== 'card') return;
    const resolution = resolvePendingCard(gameState);
    if (resolution.movementPath.length > 0) {
      animateMovement(resolution.movedPlayerId, resolution.movementPath, resolution.nextState);
      return;
    }
    setDisplayPositions(extractDisplayPositions(resolution.nextState.players));
    commitGameState(resolution.nextState);
  };

  const controlsMessage = gameState.pending?.type === 'auction'
    ? 'تا پایان مزایده، بقیه‌ی اکشن‌های نوبت قفل هستند.'
    : gameState.pending?.type === 'card'
      ? 'کارت رویداد باز است؛ بعد از بستن آن، اثر کارت اجرا می‌شود.'
      : gameState.pending
        ? 'اول خرید یا رد کردن این خانه را مشخص کن.'
        : gameState.phase === 'awaitRoll'
          ? activePlayer.inJail
            ? 'یا ۵۰ دلار بده و آزاد شو، یا تاس بنداز و برای جفت تلاش کن.'
            : 'برای شروع حرکت، تاس را از روی برد پرتاب کن.'
          : 'اکنون می‌توانی معامله کنی یا نوبت را تمام کنی.';

  const actionDisabled = isDiceSequenceActive || isPieceAnimating || Boolean(gameState.winnerId);
  const jailFailedAttempts = activePlayer.inJail ? (activePlayer.jailTurns || 0) : 0;
  const jailAutoReleaseReady = activePlayer.inJail && jailFailedAttempts >= 3;
  const jailAttemptsLeft = Math.max(0, 3 - jailFailedAttempts);
  const showJailControls = activePlayer.inJail && gameState.phase === 'awaitRoll' && !gameState.pending && !gameState.winnerId;
  const canPayBail = showJailControls && activePlayer.money >= 50 && !actionDisabled;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#2b1c14] text-white selection:bg-amber-200/30">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_15%,rgba(250,204,21,0.16),transparent_18%),radial-gradient(circle_at_82%_18%,rgba(120,53,15,0.18),transparent_24%),radial-gradient(circle_at_70%_82%,rgba(148,163,184,0.08),transparent_22%),linear-gradient(180deg,#3d2a1d_0%,#24170f_54%,#120b07_100%)]" />
        <div className="absolute inset-0 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.015)_0px,rgba(255,255,255,0.015)_2px,transparent_2px,transparent_12px)]" />
        <div className="absolute inset-x-0 top-0 h-28 bg-[linear-gradient(180deg,rgba(255,248,220,0.10),transparent)]" />
      </div>

      {drawerButtonGroups.map((group) => (
        <div key={group.positionClass} className={`absolute z-40 flex flex-col gap-2 ${group.positionClass}`}>
          {group.items.map((item) => (
            <IconButton key={item.key} icon={item.icon} label={item.label} badge={item.badge} isActive={openDrawer === item.key} onClick={() => setOpenDrawer((current) => (current === item.key ? null : item.key))} />
          ))}
        </div>
      ))}

      <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-20 flex justify-center px-16 md:px-24">
        <div
          className="w-[min(720px,100%)] rounded-[28px] border-2 px-4 py-3 shadow-[0_18px_50px_rgba(2,6,23,0.45)] bg-[#334155]"
          dir="rtl"
          style={{
            // background: `linear-gradient(145deg, ${activePlayer.theme?.strong || '#0f172a'} 0%, ${activePlayer.theme?.bg || '#1e293b'} 60%, ${activePlayer.theme?.accent || '#334155'} 100%)`,
            borderColor: hexToRgba(activePlayer.theme?.bg || '#1e293b', 0.95),
            color: getReadableTokenTextColor(activePlayer.theme || getTokenTheme(activePlayer.tokenId)),
          }}
        >
          <div className="flex items-center justify-between gap-3 max-sm:flex-wrap">
            <div className="flex min-w-0 items-center gap-3">
              <img src={activePlayer.img} alt={activePlayer.name} className="h-12 w-12 rounded-full object-cover shadow-md" />
              <div className="min-w-0">
                <div className="text-sm font-black text-white">بازیکن {activePlayer.playerId}</div>
                <div className="mt-1 truncate text-xs font-bold text-white">{activePlayer.inJail ? 'در زندان' : gameState.lastAction}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold max-sm:w-full max-sm:justify-between">
              <div className="rounded-2xl border border-black/15 bg-black/75 px-3 py-2"><MoneyText amount={activePlayer.money} /></div>
              <div className="rounded-2xl border border-black/15 bg-white/15 px-3 py-2 text-white">تعداد دارایی: {activePlayer.propertyIds.length}</div>
              <div className="rounded-2xl border border-black/15 bg-white/15 px-3 py-2 text-white">{gameState.phase === 'awaitRoll' ? 'آماده پرتاب' : 'بعد از حرکت'}</div>
            </div>
          </div>
        </div>
      </div>

      <main className="relative z-10 flex h-full items-center justify-center px-2 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-[calc(env(safe-area-inset-top)+82px)] md:px-4 md:pt-[calc(env(safe-area-inset-top)+88px)]">
        <div className="relative flex items-center justify-center">
          <div
            ref={boardRef}
            className="relative grid rounded-[30px] border border-[#5b3922] bg-[linear-gradient(135deg,#a9784d_0%,#835632_42%,#b28053_100%)] p-[4px] shadow-[0_30px_110px_rgba(27,15,8,0.52)] md:rounded-[36px] md:p-2"
            style={{
              width: boardSize,
              height: boardSize,
              gridTemplateColumns: 'repeat(11, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(11, minmax(0, 1fr))',
              gap: viewport.width < 640 ? 2 : 4,
            }}
          >
            <div className="col-start-2 col-end-11 row-start-2 row-end-11 relative overflow-hidden rounded-[22px] border border-[#533420]/70 bg-[radial-gradient(ellipse_at_center,#64795c_0%,#4b5b45_42%,#322f26_100%)] shadow-inner md:rounded-[28px]">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,248,220,0.16),transparent_24%),repeating-linear-gradient(135deg,rgba(255,255,255,0.025)_0px,rgba(255,255,255,0.025)_2px,transparent_2px,transparent_16px)] opacity-60" />
              <div className="absolute left-[8%] top-[10%] z-10"><CenterDeck ref={chanceDeckRef} type="chance" /></div>
              <div className="absolute bottom-[28%] right-[8%] z-10"><CenterDeck ref={chestDeckRef} type="chest" /></div>

              {moneyBursts.map((burst) => (
                <div key={burst.id} className={`pointer-events-none absolute z-30 text-sm font-black md:text-base ${burst.amount > 0 ? 'text-emerald-300' : 'text-rose-300'} animate-money-burst`} style={{ ...getBurstStyle(burst.tileIndex), transform: 'translate(-50%, -50%)' }}>
                  {formatBurstAmount(burst.amount)}
                </div>
              ))}

              <div className="pointer-events-none absolute left-1/2 top-[12%] z-30 flex -translate-x-1/2 flex-col items-center gap-2">
                {statusBursts.map((burst) => {
                  const surface = getLogToneStyle(burst.tone);
                  return (
                    <div key={burst.id} className="animate-status-burst rounded-full border px-4 py-2 text-xs font-black shadow-[0_14px_34px_rgba(2,6,23,0.34)] md:text-sm" style={{ background: surface.background, borderColor: surface.borderColor, color: surface.color }}>
                      {burst.label}
                    </div>
                  );
                })}
              </div>

              <div className="absolute bottom-[8%] left-1/2 z-20 flex w-[min(56%,338px)] -translate-x-1/2 flex-col items-center rounded-[30px] border border-[#5d4128] bg-[linear-gradient(180deg,rgba(250,243,227,0.96)_0%,rgba(233,221,196,0.94)_100%)] px-4 py-4 text-[#3f2b1d] shadow-[0_24px_60px_rgba(36,22,12,0.34)] backdrop-blur-xl md:px-5">
                {showJailControls ? (
                  <div className="mb-3 w-full rounded-[24px] border-2 border-[#2f6f3a] bg-[linear-gradient(135deg,#dff2d8_0%,#b9ddac_100%)] p-3 text-right shadow-[inset_0_1px_0_rgba(255,255,255,0.36)]">
                    <div className="relative overflow-hidden rounded-[18px] border-2 border-[#2f6f3a] bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.16)_0px,rgba(255,255,255,0.16)_8px,transparent_8px,transparent_16px),linear-gradient(180deg,#d9efca_0%,#b9dca9_100%)] px-4 py-3">
                      <div className="pointer-events-none absolute -left-2 top-1/2 -translate-y-1/2 text-[3.6rem] font-black text-[#2f6f3a]/12">$</div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-black tracking-[0.24em] text-[#2f6f3a]">JAIL PASS</div>
                          <div className="mt-1 text-xl font-black text-[#214c27]">۵۰ دلار</div>
                        </div>
                        <div className="rounded-full border border-[#2f6f3a]/55 bg-white/60 px-3 py-1 text-[11px] font-black text-[#2f6f3a]">اسکناس آزادی</div>
                      </div>
                      <div className="mt-2 text-xs font-bold leading-5 text-[#365134]">
                        {jailAutoReleaseReady
                          ? 'سه تلاش ناموفق انجام شده؛ این نوبت با پرتاب تاس، رایگان از زندان آزاد می‌شوی.'
                          : `یا ۵۰ دلار پرداخت کن، یا برای جفت تاس تلاش کن. ${jailAttemptsLeft} تلاش تا آزادی رایگان باقی مانده است.`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handlePayJailBail}
                      disabled={!canPayBail}
                      className={`mt-3 w-full rounded-2xl border-[3px] px-4 py-2.5 text-sm font-black transition ${canPayBail ? 'border-[#2f6f3a] bg-[#e8f6df] text-[#214c27] active:scale-[0.988]' : 'cursor-not-allowed border-[#95af90] bg-[#edf3ea] text-[#71816f]'}`}
                    >
                      پرداخت ۵۰$ و آزادی
                    </button>
                  </div>
                ) : null}
                <div className="text-[11px] font-black tracking-[0.28em] text-[#86684a]">TURN {gameState.turnNumber}</div>
                <div className="mt-2 flex items-center gap-6 md:gap-8">
                  <Dice3D value={diceValues[0]} rolling={isDiceRolling} size={viewport.width < 640 ? 50 : 66} />
                  <Dice3D value={diceValues[1]} rolling={isDiceRolling} size={viewport.width < 640 ? 50 : 66} />
                </div>
                <div className="mt-3 text-center text-[13px] font-bold text-[#5e4a37]">{diceValues[0]} + {diceValues[1]}</div>
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  disabled={actionDisabled || Boolean(gameState.pending)}
                  className={`mt-4 w-full rounded-2xl border-[3px] px-4 py-3 text-sm font-black shadow-[0_12px_26px_rgba(64,38,17,0.16)] transition md:text-base ${actionDisabled || gameState.pending ? 'cursor-not-allowed border-[#b9ac97] bg-[#e7ddd0] text-[#8e8476]' : 'border-[#2f6f3a] bg-[#3f8b4d] text-white active:scale-[0.985]'}`}
                >
                  {primaryButtonLabel}
                </button>
              </div>

              {gameState.pending?.type === 'buy' ? (
                <PendingPrompt
                  pendingTile={pendingTile}
                  currentPlayer={activePlayer}
                  onBuy={() => commitGameState(buyPendingProperty(gameState))}
                  onSkip={() => commitGameState(skipPendingProperty(gameState))}
                  onAuction={() => commitGameState(startPendingPropertyAuction(gameState))}
                  boardRect={boardRect}
                />
              ) : null}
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
          <div className="rounded-[22px] border border-slate-700 bg-[linear-gradient(180deg,#111c2d_0%,#0c1522_100%)] p-4 text-sm leading-7 text-slate-200">
            <div>بازیکن فعلی: <span className="font-black text-white">{activePlayer.playerId}</span></div>
            <div>پول: <MoneyText amount={activePlayer.money} /></div>
            <div>عدد آخر: <span className="font-black text-white">{diceValues[0]} + {diceValues[1]}</span></div>
            <div className="mt-2 text-xs text-white/55">{controlsMessage}</div>
          </div>

          <button type="button" onClick={() => setTradeOpen(true)} disabled={!canStartTrade(gameState) || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${canStartTrade(gameState) && !actionDisabled ? 'bg-cyan-300 text-slate-950 active:scale-[0.99]' : 'cursor-not-allowed bg-slate-800 text-slate-500'}`}>
            <FaHandshake />معامله
          </button>

          <button type="button" onClick={handleEndTurn} disabled={gameState.phase !== 'awaitEndTurn' || Boolean(gameState.pending) || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${gameState.phase === 'awaitEndTurn' && !gameState.pending && !actionDisabled ? 'bg-emerald-400 text-slate-950 active:scale-[0.99]' : 'cursor-not-allowed bg-slate-800 text-slate-500'}`}>
            اتمام نوبت
          </button>

          <button type="button" onClick={handleNewGame} className="flex w-full items-center justify-center gap-2 rounded-[22px] border border-slate-700 bg-[linear-gradient(180deg,#162235_0%,#0b1422_100%)] px-4 py-4 text-sm font-black text-white transition active:scale-[0.99]">
            <FaRotateRight />بازی جدید
          </button>
        </div>
      </DrawerPanel>

      <TradeModal isOpen={tradeOpen} activePlayer={activePlayer} players={gameState.players} getAssetsForPlayer={getAssetsForPlayer} onClose={() => setTradeOpen(false)} onConfirm={handleTradeConfirm} />
      <AuctionModal pendingAuction={gameState.pending?.type === 'auction' ? gameState.pending : null} players={gameState.players} nowMs={auctionNow} onBid={handleAuctionBid} onWithdraw={handleAuctionWithdraw} />
      <CardRevealModal card={cardReveal?.card || null} isOpen={Boolean(cardReveal)} onClose={handleCardRevealClose} originRect={cardReveal?.originRect || null} boardRect={boardRect} lockedUntil={cardReveal?.lockedUntil || 0} />
      <ModalTileInfo key={activeTile ? `${activeTile.type}-${activeTile.name}` : 'tile-empty'} tile={activeTile} isOpen={Boolean(activeTile)} onClose={() => { setActiveTile(null); setActiveTileRect(null); }} originRect={activeTileRect} boardRect={boardRect} />
    </div>
  );
}
