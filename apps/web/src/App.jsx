import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { FaBan, FaBars, FaCheck, FaChevronDown, FaChevronUp, FaCoins, FaGift, FaHandshake, FaHouse, FaMinus, FaMoneyBillWave, FaPlus, FaQuestion, FaRectangleList, FaRotateRight, FaTrophy, FaUsers, FaXmark } from 'react-icons/fa6';
import { boardData, formatMoney, getTilePosition } from './components/constants';
import BoardTile from './components/BoardTile';
import CardRevealModal from './components/CardRevealModal';
import Dice3D from './components/Dice3D';
import ModalTileInfo from './components/ModalTileInfo';
import { applyRoll, buildOnTile, buyPendingProperty, canBuildOnTile, canStartTrade, createInitialGameState, declineAuctionInvitation, endTurn, executeTrade, finalizeAuction, getPlayerAssets, hydrateSavedState, joinAuctionInvitation, payJailBail, resetGame, resolveAuctionInvitation, resolvePendingCard, skipPendingProperty, startPendingPropertyAuction, submitAuctionBid, withdrawFromAuction } from './game/engine.js';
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
  auctionBid: '/sounds/auction-bid.mp3',
  auctionWithdraw: '/sounds/auction-withdraw.mp3',
  auctionWin: '/sounds/auction-win.mp3',
};

const JAIL_BAIL_AMOUNT = 50;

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

const FALLBACK_LOG_REASONS = {
  info: 'شروع نوبت',
  notice: 'رویداد',
  neutral: 'رویداد',
  payment: 'پرداخت',
  purchase: 'خرید ملک',
  success: 'دریافت',
  warning: 'هشدار',
  jail: 'زندان',
  auction: 'مزایده',
  trade: 'معامله',
  danger: 'بحران',
};

const getFallbackLogReason = (tone = 'neutral') => FALLBACK_LOG_REASONS[tone] || 'رویداد';

const formatJalaliLogDate = (timestamp) => {
  const date = timestamp ? new Date(timestamp) : new Date();
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toLocaleString('fa-IR');
  }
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

const CLASSIC_UI = {
  ink: '#5a3d2b',
  inkSoft: '#8b6b51',
  panelBorder: '#c39a73',
  panel: 'linear-gradient(180deg,#fbf4ea 0%,#f0ddc4 100%)',
  panelSoft: 'linear-gradient(180deg,#fdf8f1 0%,#f3e5d3 100%)',
  panelRich: 'linear-gradient(180deg,#f4e7d3 0%,#e7cfb0 100%)',
  green: 'linear-gradient(180deg,#cfe5bf 0%,#a8cf98 100%)',
  greenText: '#365235',
  blue: 'linear-gradient(180deg,#dfeef4 0%,#c7dce8 100%)',
  rose: 'linear-gradient(180deg,#f3dfd8 0%,#e9c4bc 100%)',
  amber: 'linear-gradient(180deg,#f5e8c7 0%,#e9d09f 100%)',
  wood: 'linear-gradient(180deg,#c69a70 0%,#ab7d56 100%)',
};

const LOG_TONE_STYLES = {
  payment: { background: 'linear-gradient(180deg,#f3dfd8 0%,#e7c0b5 100%)', borderColor: 'rgba(186,108,87,0.45)', color: '#5a2f20', useDarkText: true },
  purchase: { background: 'linear-gradient(180deg,#dce9cf 0%,#bfd7ae 100%)', borderColor: 'rgba(94,135,74,0.4)', color: '#38512c', useDarkText: true },
  success: { background: 'linear-gradient(180deg,#ddeccf 0%,#c3d9aa 100%)', borderColor: 'rgba(90,130,70,0.42)', color: '#38512c', useDarkText: true },
  warning: { background: 'linear-gradient(180deg,#f5e8c7 0%,#e7d2a5 100%)', borderColor: 'rgba(177,133,63,0.45)', color: '#6f5327', useDarkText: true },
  jail: { background: 'linear-gradient(180deg,#eedfcb 0%,#e2c59e 100%)', borderColor: 'rgba(167,119,64,0.45)', color: '#6a461d', useDarkText: true },
  notice: { background: 'linear-gradient(180deg,#efe4d6 0%,#e3ceb8 100%)', borderColor: 'rgba(145,111,83,0.36)', color: '#5a3d2b', useDarkText: true },
  neutral: { background: 'linear-gradient(180deg,#efe4d6 0%,#e3ceb8 100%)', borderColor: 'rgba(145,111,83,0.36)', color: '#5a3d2b', useDarkText: true },
  info: { background: 'linear-gradient(180deg,#e3edf2 0%,#cadbe2 100%)', borderColor: 'rgba(99,128,144,0.34)', color: '#4b6470', useDarkText: true },
  auction: { background: 'linear-gradient(180deg,#ebe0ef 0%,#dac5e4 100%)', borderColor: 'rgba(125,98,149,0.34)', color: '#5d456d', useDarkText: true },
  trade: { background: 'linear-gradient(180deg,#deebe5 0%,#c5ddd4 100%)', borderColor: 'rgba(88,132,120,0.34)', color: '#44675d', useDarkText: true },
  danger: { background: 'linear-gradient(180deg,#f2dedd 0%,#e3bebd 100%)', borderColor: 'rgba(169,93,90,0.34)', color: '#6e3a39', useDarkText: true },
};

const getLogToneStyle = (tone) => LOG_TONE_STYLES[tone] || LOG_TONE_STYLES.neutral;

function IconButton({ icon, label, isActive, onClick, badge }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex h-12 w-12 items-center justify-center rounded-2xl border shadow-[0_12px_24px_rgba(95,67,43,0.18)] transition active:scale-95 ${isActive ? 'border-[#b58c64] bg-[linear-gradient(180deg,#f5e8d4_0%,#e7caa7_100%)] text-[#5a3d2b]' : 'border-[#cfb08f] bg-[linear-gradient(180deg,#fbf6ee_0%,#f0dec5_100%)] text-[#75543b]'}`}
      aria-label={label}
      title={label}
    >
      <span className="text-lg">{icon}</span>
      {badge ? <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-500 px-1 text-[10px] font-black text-white">{badge}</span> : null}
      <span className="pointer-events-none absolute right-[calc(100%+10px)] whitespace-nowrap rounded-xl border border-[#cfb08f] bg-[linear-gradient(180deg,#fdf8f1_0%,#f2e1cb_100%)] px-2 py-1 text-[11px] font-bold text-[#6d503a] opacity-0 shadow-[0_8px_18px_rgba(95,67,43,0.12)] transition group-hover:opacity-100 max-md:hidden">{label}</span>
    </button>
  );
}

function DrawerPanel({ title, open, onClose, children, position = 'left' }) {
  const sideClass = position === 'left' ? 'left-3 md:left-4' : 'right-3 md:right-4';
  const translateClass = position === 'left' ? (open ? 'translate-x-0 opacity-100' : '-translate-x-[110%] opacity-0') : (open ? 'translate-x-0 opacity-100' : 'translate-x-[110%] opacity-0');
  return (
    <div className={`pointer-events-none absolute top-[calc(env(safe-area-inset-top)+64px)] z-40 h-[min(72vh,680px)] w-[min(92vw,360px)] ${sideClass} ${translateClass} transition duration-300 ease-out`}>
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

function MoneyText({ amount }) {
  const colorClass = amount >= 0 ? 'text-emerald-800' : 'text-rose-800';
  return <span className={`font-black ${colorClass}`}>{formatMoney(amount)}</span>;
}

function PlayerSummaryCard({ player, isCurrent = false }) {
  const theme = player.theme || getTokenTheme(player.tokenId);
  const textColor = getReadableTokenTextColor(theme);
  return (
    <div
      dir="rtl"
      className="rounded-[22px] border p-3 shadow-[0_10px_24px_rgba(95,67,43,0.14)]"
      style={{
        background: isCurrent ? 'linear-gradient(145deg,#f6ead6 0%,#ecd3b2 100%)' : 'linear-gradient(145deg,#fcf6ed 0%,#f1dfc6 100%)',
        borderColor: isCurrent ? hexToRgba(theme.bg, 0.42) : '#d5b28e',
        color: '#5a3d2b',
      }}
    >
      <div className="flex items-center gap-3">
        <img src={player.img} alt={player.name} className="h-12 w-12 rounded-2xl border-2 object-cover shadow-md" style={{ borderColor: hexToRgba(theme.bg, 0.55) }} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-black">
            <span>بازیکن {player.playerId}</span>
            {player.bankrupt ? <span className="rounded-full bg-[#d8b2a9]/70 px-2 py-0.5 text-[10px] text-[#70423b]">ورشکسته</span> : null}
            {player.inJail ? <span className="rounded-full bg-[#ead8b2]/80 px-2 py-0.5 text-[10px] text-[#7a5a2a]">زندان</span> : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-bold" style={{ color: '#8b6b51' }}>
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
          <div key={player.playerId} className="overflow-hidden rounded-[24px] border border-[#d2b18d] bg-[linear-gradient(180deg,#fcf7ef_0%,#f0dfc7_100%)] shadow-[0_8px_22px_rgba(95,67,43,0.12)]">
            <button
              type="button"
              onClick={() => toggleOpen(player.playerId)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right"
              style={{ background: 'linear-gradient(140deg,#f6ead8 0%,#e8ccaa 100%)', color: '#5a3d2b' }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black">بازیکن {player.playerId}</div>
                <div className="mt-1 text-xs font-bold opacity-90">{assets.length} دارایی</div>
              </div>
              <div className="flex items-center gap-3">
                <div className={`text-sm font-black ${player.money >= 0 ? 'text-emerald-800' : 'text-rose-800'}`}>{formatMoney(player.money)}</div>
                {isOpen ? <FaChevronUp /> : <FaChevronDown />}
              </div>
            </button>
            {isOpen ? (
              <div className="space-y-3 bg-[linear-gradient(180deg,#fdf9f1_0%,#f3e5d2_100%)] p-3">
                {assets.length === 0 ? <div className="rounded-[20px] border border-dashed border-[#ceb08f] bg-white/45 p-4 text-sm text-[#8b6b51]">هنوز ملکی ثبت نشده است.</div> : assets.map((asset) => (
                  <div key={asset.tileIndex} className="rounded-[20px] border border-[#d6b795] bg-[linear-gradient(180deg,#fffdf8_0%,#f5eadb_100%)] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="whitespace-pre-line text-sm font-black text-[#5a3d2b]">{asset.name}</div>
                        <div className="mt-1 text-xs text-[#7e624c]">اجاره: {formatMoney(asset.currentRent)} • ساخت: {formatMoney(asset.houseCost)}</div>
                        <div className="mt-1 text-xs text-[#9a7b62]">{asset.hotel ? 'هتل ساخته شده' : `${asset.houses} خانه`}</div>
                      </div>
                      {asset.type === 'property' ? (
                        <button
                          type="button"
                          onClick={() => onBuild(asset.tileIndex, player.playerId)}
                          disabled={!asset.canBuild || player.playerId !== activePlayerId}
                          className={`rounded-2xl px-3 py-2 text-xs font-black transition ${asset.canBuild ? 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.98]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}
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
  const text = entry.text || '';
  const amountColor = getMoneyHighlightClass(entry.moneyDelta, useDarkText);
  const pattern = /(بازیکن\s*)(\d+)|(\$?\d+\$?)/g;
  const nodes = [];
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(<span key={`${entry.id}-t-${lastIndex}`}>{text.slice(lastIndex, match.index)}</span>);

    if (match[1] && match[2]) {
      nodes.push(
        <span key={`${entry.id}-p-${match.index}`}>
          {match[1]}<span className="font-black text-rose-700">{match[2]}</span>
        </span>
      );
    } else if (match[3]) {
      nodes.push(<span key={`${entry.id}-m-${match.index}`} className="font-black text-rose-700">{match[3]}</span>);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) nodes.push(<span key={`${entry.id}-t-end`}>{text.slice(lastIndex)}</span>);
  return <span>{nodes}</span>;
}

function EventLog({ entries, players }) {
  const PAGE_SIZE = 8;
  const [page, setPage] = useState(1);
  const playerMap = useMemo(() => Object.fromEntries(players.map((player) => [player.playerId, player])), [players]);
  const totalPages = Math.max(1, Math.ceil((entries?.length || 0) / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedEntries = (entries || []).slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3" dir="rtl">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pl-1 pr-1">
        {pagedEntries.map((entry) => {
          const sourcePlayer = entry.playerId ? playerMap[entry.playerId] : null;
          const targetPlayer = entry.targetPlayerId ? playerMap[entry.targetPlayerId] : null;
          const surface = getLogToneStyle(entry.tone);
          const reason = entry.reason || getFallbackLogReason(entry.tone);
          return (
            <div key={entry.id} className="rounded-[18px] border px-3 py-2 text-sm font-bold leading-6 shadow-[0_8px_22px_rgba(2,6,23,0.22)]" style={{ background: surface.background, borderColor: surface.borderColor, color: surface.color }}>
              <div className="flex items-start justify-between gap-3 text-[11px] font-black opacity-85">
                <div className="flex flex-wrap items-center gap-2">
                  {sourcePlayer ? <span>بازیکن <span className="text-rose-700">{sourcePlayer.playerId}</span></span> : <span>رویداد بازی</span>}
                  {targetPlayer ? <span>→ بازیکن <span className="text-rose-700">{targetPlayer.playerId}</span></span> : null}
                  <span className="rounded-full bg-black/80 px-2 py-0.5 text-slate-200">{reason}</span>
                </div>
                <span className="shrink-0 rounded-full bg-white/45 px-2 py-0.5 text-[10px] font-black text-[#5a3d2b]">{formatJalaliLogDate(entry.at)}</span>
              </div>
              <div className="mt-1">
                <HighlightedLogText entry={entry} useDarkText={surface.useDarkText} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 rounded-[18px] border border-[#d2b08d] bg-white/45 px-3 py-2 text-[11px] font-black text-[#5a3d2b]">
        <button
          type="button"
          onClick={() => setPage((current) => Math.max(1, current - 1))}
          disabled={safePage <= 1}
          className={`rounded-full px-3 py-1 transition ${safePage <= 1 ? 'cursor-not-allowed bg-[#eadbc8] text-[#a58b72]' : 'bg-black/80 text-slate-200 active:scale-95'}`}
        >
          جدیدتر
        </button>
        <div className="rounded-full bg-black/80 px-3 py-1 text-slate-200 shadow-sm">صفحه {safePage} از {totalPages} • {(entries || []).length} رویداد</div>
        <button
          type="button"
          onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          disabled={safePage >= totalPages}
          className={`rounded-full px-3 py-1 transition ${safePage >= totalPages ? 'cursor-not-allowed bg-[#eadbc8] text-[#a58b72]' : 'bg-black/80 text-slate-200 active:scale-95'}`}
        >
          قدیمی‌تر
        </button>
      </div>
    </div>
  );
}

function PendingPrompt({ pendingTile, pendingBuy, currentPlayer, nowMs, onBuy, onSkip, onAuction, boardRect }) {
  if (!pendingTile || !currentPlayer) return null;
  const remainingMs = Math.max(0, (pendingBuy?.endsAt || 0) - nowMs);
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const durationMs = pendingBuy?.durationMs || 20000;
  const progress = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));
  const auctionDisabled = Boolean(pendingBuy?.auctionDisabled);

  return (
    <ModalTileInfo
      tile={pendingTile}
      isOpen={true}
      onClose={null}
      originRect={null}
      boardRect={boardRect}
      mode="pending"
      subtitle={`فرصت خرید برای بازیکن ${currentPlayer.playerId}`}
      note={`۲۰ ثانیه فرصت خرید داری؛ پایان زمان یعنی رد خودکار ملک.`}
      footer={(
        <div className="tile-buy-timer">
          <div className="tile-buy-timer__text">زمان: <span>{secondsLeft}</span> ثانیه</div>
          <div className="tile-buy-timer__bar">
            <div className="tile-buy-timer__fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}
      actions={[
        { key: 'buy', label: 'خرید ملک', onClick: onBuy, variant: 'success' },
        { key: 'skip', label: 'رد کردن', onClick: onSkip, variant: 'neutral' },
        { key: 'auction', label: auctionDisabled ? 'مزایده غیرفعال' : 'شروع مزایده', onClick: onAuction, variant: 'warning', disabled: auctionDisabled },
      ]}
    />
  );
}

function AuctionInviteModal({ pendingInvite, players, nowMs, onJoin, onDecline }) {
  if (!pendingInvite) return null;
  const tile = boardData[pendingInvite.tileIndex];
  const remainingMs = Math.max(0, pendingInvite.endsAt - nowMs);
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const candidates = players.filter((player) => pendingInvite.candidatePlayerIds.includes(player.playerId));
  const joined = new Set(pendingInvite.joinedPlayerIds || []);
  const declined = new Set(pendingInvite.declinedPlayerIds || []);
  const decidedCount = joined.size + declined.size;

  return (
    <div className="fixed inset-0 z-[2290] flex items-center justify-center bg-[#5a3d2b]/35 px-4" dir="rtl">
      <div className="w-[min(96vw,820px)] overflow-hidden rounded-[34px] border border-[#c59b74] bg-[linear-gradient(180deg,#fbf4ea_0%,#f0ddc5_100%)] shadow-[0_26px_70px_rgba(95,67,43,0.24)]">
        <div className="border-b border-[#d7b895] bg-[linear-gradient(180deg,#fff8ef_0%,#efd9bd_100%)] px-5 py-4 text-[#5a3d2b]">
          <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d8b58f] bg-white/55 px-3 py-1 text-[11px] font-black text-[#8a6648]">
                <FaHandshake /> دعوت به مزایده
              </div>
              <div className="mt-3 whitespace-pre-line text-[28px] leading-none font-black text-[#4f3524]">{tile.name}</div>
              <div className="mt-2 text-sm font-bold text-[#7d5e45]">قیمت شروع {formatMoney(pendingInvite.openingBid)} است. هر بازیکن تا پایان تایمر وضعیت خودش را مشخص می‌کند.</div>
            </div>
            <div className="rounded-[22px] border border-[#d4b390] bg-white/60 px-4 py-3 text-center text-[#5a3d2b]">
              <div className="text-[11px] font-black text-[#8b6b51]">زمان تصمیم</div>
              <div className="mt-1 text-[30px] font-black leading-none">{secondsLeft}</div>
              <div className="mt-1 text-[10px] font-bold text-[#9a7a61]">{decidedCount}/{candidates.length}</div>
            </div>
          </div>
        </div>

        <div className="grid gap-3 p-5 md:grid-cols-2">
          {candidates.map((player) => {
            const hasJoined = joined.has(player.playerId);
            const hasDeclined = declined.has(player.playerId);
            const decided = hasJoined || hasDeclined;
            return (
              <div key={player.playerId} className={`rounded-[24px] border p-4 shadow-[0_12px_28px_rgba(95,67,43,0.12)] ${hasJoined ? 'border-[#b4cf9a] bg-[linear-gradient(145deg,#f5fbef_0%,#dceccc_100%)]' : hasDeclined ? 'border-[#d9b0a8] bg-[linear-gradient(145deg,#fff7f3_0%,#efd6ce_100%)]' : 'border-[#d2b08d] bg-[linear-gradient(145deg,#fcf6ed_0%,#f1dfc6_100%)]'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-black text-[#5a3d2b]">بازیکن {player.playerId}</div>
                    <div className="mt-1 text-xs font-bold text-[#8b6b51]">موجودی: {formatMoney(player.money)}</div>
                  </div>
                  {hasJoined ? <span className="rounded-full bg-[#d9e9cf] px-2.5 py-1 text-[11px] font-black text-[#365235]">شرکت می‌کند</span> : null}
                  {hasDeclined ? <span className="rounded-full bg-[#f0ddd5] px-2.5 py-1 text-[11px] font-black text-[#70423b]">شرکت نمی‌کند</span> : null}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => onJoin(player.playerId)} disabled={decided} className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition ${decided ? 'cursor-not-allowed border-[#d9c7b2] bg-white/35 text-[#9a8068]' : 'border-[#b8cf9d] bg-[linear-gradient(180deg,#e8f4df_0%,#cfe5bf_100%)] text-[#365235] active:scale-[0.985]'}`}>
                    <FaCheck /> شرکت می‌کنم
                  </button>
                  <button type="button" onClick={() => onDecline(player.playerId)} disabled={decided} className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition ${decided ? 'cursor-not-allowed border-[#d9c7b2] bg-white/35 text-[#9a8068]' : 'border-[#dfb5ad] bg-[linear-gradient(180deg,#f7e7e2_0%,#ebc9c1_100%)] text-[#70423b] active:scale-[0.985]'}`}>
                    <FaBan /> نمی‌خواهم
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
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
  const isAwarding = pendingAuction.auctionStatus === 'awarding' && pendingAuction.awardedWinnerId;
  const incrementSteps = [1, 20, 50, 100];

  const setBidValue = (playerId, nextValue) => {
    setBidInputs((current) => ({ ...current, [playerId]: String(Math.max(0, Number(nextValue) || 0)) }));
  };

  const nudgeBid = (playerId, delta) => {
    setBidInputs((current) => {
      const currentValue = Number(current[playerId] || minimumBid) || minimumBid;
      return { ...current, [playerId]: String(Math.max(minimumBid, currentValue + delta)) };
    });
  };

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-[#5a3d2b]/35 px-4" dir="rtl">
      <div className={`relative w-[min(96vw,900px)] overflow-hidden rounded-[34px] border border-[#c59b74] bg-[linear-gradient(180deg,#fbf4ea_0%,#f0ddc5_100%)] shadow-[0_26px_70px_rgba(95,67,43,0.24)] ${isAwarding ? 'auction-awarding-glow' : ''}`}>
        {isAwarding ? (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(235,196,104,0.22),transparent_38%)]">
            <div className="animate-auction-win rounded-[34px] border border-[#d5b267] bg-[linear-gradient(180deg,#fff8dd_0%,#f1d899_100%)] px-8 py-6 text-center text-[#6b4d1f] shadow-[0_22px_60px_rgba(129,88,28,0.22)]">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white/55 text-3xl"><FaTrophy /></div>
              <div className="mt-3 text-2xl font-black">بازیکن {pendingAuction.awardedWinnerId} برنده مزایده شد!</div>
              <div className="mt-2 text-sm font-bold">خرید با {formatMoney(pendingAuction.awardedAmount || pendingAuction.currentBid)} ثبت می‌شود...</div>
            </div>
          </div>
        ) : null}

        <div className="border-b border-[#d7b895] bg-[linear-gradient(180deg,#fff8ef_0%,#efd9bd_100%)] px-5 py-4 text-[#5a3d2b]">
          <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d8b58f] bg-white/55 px-3 py-1 text-[11px] font-black text-[#8a6648]">
                <FaCoins /> مزایده عمومی
              </div>
              <div className="mt-3 whitespace-pre-line text-[28px] leading-none font-black text-[#4f3524]">{tile.name}</div>
              <div className="mt-2 text-sm font-bold text-[#7d5e45]">قیمت شروع {formatMoney(pendingAuction.openingBid)} است. هر پیشنهاد معتبر، تایمر را روی {Math.round((pendingAuction.durationMs || 12000) / 1000)} ثانیه برمی‌گرداند.</div>
            </div>
            <div className="rounded-[22px] border border-[#d4b390] bg-white/60 px-4 py-3 text-center text-[#5a3d2b]">
              <div className="text-[11px] font-black text-[#8b6b51]">{isAwarding ? 'ثبت نتیجه' : 'زمان باقی‌مانده'}</div>
              <div className="mt-1 text-[30px] font-black leading-none">{secondsLeft}</div>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-[22px] border border-[#d3b08a] bg-[linear-gradient(180deg,#fffaf3_0%,#f4e5d2_100%)] p-4 text-sm leading-7 text-[#6b503a]">
            <div>کمترین پیشنهاد فعلی: <span className="font-black text-[#9d6b2f]">{formatMoney(minimumBid)}</span></div>
            <div>پیشنهاد برتر: {pendingAuction.highestBidderId ? <span className="font-black text-emerald-800">بازیکن {pendingAuction.highestBidderId} با {formatMoney(pendingAuction.currentBid)}</span> : <span className="font-black text-[#5a3d2b]">هنوز پیشنهادی ثبت نشده است</span>}</div>
            <div className="mt-1 text-xs text-[#8b6b51]">پیشتاز تا وقتی نفر دیگری پیشنهاد بالاتر ندهد، نمی‌تواند پیشنهاد تازه بدهد یا عقب‌نشینی کند.</div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {eligiblePlayers.map((player) => {
              const withdrawn = pendingAuction.withdrawnPlayerIds?.includes(player.playerId);
              const isLeader = pendingAuction.highestBidderId === player.playerId;
              const suggested = bidInputs[player.playerId] ?? String(minimumBid);
              const numericBid = Number(suggested) || 0;
              const insufficient = numericBid > player.money || player.money < minimumBid;
              const isDisabled = withdrawn || isLeader || isAwarding || player.bankrupt;
              const cardClass = withdrawn
                ? 'border-[#d9b0a8] bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.72),transparent_36%),linear-gradient(145deg,#fff4ef_0%,#ecd4cc_100%)] opacity-80'
                : isLeader
                  ? 'border-[#c4d9aa] bg-[radial-gradient(circle_at_top_left,rgba(232,245,219,0.95),transparent_42%),linear-gradient(145deg,#fbf8ee_0%,#e4efd8_100%)] shadow-[0_0_0_4px_rgba(191,215,174,0.22),0_12px_28px_rgba(95,67,43,0.14)]'
                  : 'border-[#d2b08d] bg-[linear-gradient(145deg,#fcf6ed_0%,#f1dfc6_100%)]';
              return (
                <div key={player.playerId} className={`rounded-[24px] border p-4 shadow-[0_12px_28px_rgba(95,67,43,0.14)] transition ${cardClass}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-black text-[#5a3d2b]">بازیکن {player.playerId}</div>
                      <div className="mt-1 text-xs font-bold text-[#8b6b51]">موجودی: {formatMoney(player.money)}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-black">
                      {isLeader ? <span className="rounded-full bg-[#d9e9cf] px-2.5 py-1 text-[#365235]">پیشتاز</span> : null}
                      {withdrawn ? <span className="rounded-full bg-[#f0ddd5] px-2.5 py-1 text-[#70423b]">عقب‌نشینی کرده</span> : null}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                    <input
                      value={suggested}
                      onChange={(event) => setBidValue(player.playerId, event.target.value.replace(/[^\d]/g, ''))}
                      disabled={isDisabled}
                      className="w-full rounded-2xl border border-[#d3b08a] bg-white/80 px-4 py-3 text-sm font-black text-[#5a3d2b] outline-none disabled:cursor-not-allowed disabled:bg-white/40"
                      placeholder={String(minimumBid)}
                    />
                    <button
                      type="button"
                      onClick={() => onBid(player.playerId, Number(suggested) || 0)}
                      disabled={isDisabled || insufficient}
                      className={`rounded-2xl px-4 py-3 text-sm font-black transition ${isDisabled || insufficient ? 'cursor-not-allowed bg-white/45 text-[#8b6b51]/70' : 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.985]'}`}
                    >
                      ثبت پیشنهاد
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {incrementSteps.map((step) => (
                      <button key={`plus-${step}`} type="button" onClick={() => nudgeBid(player.playerId, step)} disabled={isDisabled} className="rounded-xl border border-[#d0ae8a] bg-white/48 px-2 py-1.5 text-[11px] font-black text-[#5a3d2b] disabled:cursor-not-allowed disabled:opacity-45"><FaPlus className="inline" />{step}</button>
                    ))}
                    {incrementSteps.map((step) => (
                      <button key={`minus-${step}`} type="button" onClick={() => nudgeBid(player.playerId, -step)} disabled={isDisabled} className="rounded-xl border border-[#d0ae8a] bg-white/36 px-2 py-1.5 text-[11px] font-black text-[#70423b] disabled:cursor-not-allowed disabled:opacity-45"><FaMinus className="inline" />{step}</button>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="text-xs font-bold text-[#8b6b51]">{isLeader ? 'فعلاً پیشتاز است؛ باید منتظر پیشنهاد دیگران بماند.' : withdrawn ? 'دیگر در این مزایده شرکت نمی‌کند.' : insufficient ? 'برای این قیمت پول کافی ندارد.' : `پیشنهاد بعدی از ${formatMoney(minimumBid)} به بالا`}</div>
                    <button
                      type="button"
                      onClick={() => onWithdraw(player.playerId)}
                      disabled={isDisabled}
                      className={`rounded-2xl border px-3 py-2 text-xs font-black transition ${isDisabled ? 'cursor-not-allowed border-black/10 bg-white/35 text-[#8b6b51]/70' : 'border-[#d0ae8a] bg-[linear-gradient(180deg,#f3dfd8_0%,#e8c3bc_100%)] text-[#70423b] active:scale-[0.985]'}`}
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
  const accent = isChance ? 'from-amber-100 via-[#fff8e7] to-[#f2dfb5] border-[#d7b365] text-[#6b4d1f]' : 'from-sky-100 via-[#f3fbff] to-[#d5ebf3] border-[#90b8c9] text-[#355a6a]';
  const woodShadow = isChance ? 'shadow-[0_18px_30px_rgba(169,117,49,0.20)]' : 'shadow-[0_18px_30px_rgba(93,132,145,0.18)]';
  return (
    <div ref={ref} className={`relative h-[20%] w-[25%] min-h-[100px] min-w-[200px] ${woodShadow}`}>
      <div className="absolute inset-0 rounded-[22px] border-[3px] border-[#8b613e] bg-[linear-gradient(180deg,#c79b71_0%,#9f734e_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]" />
      <div className={`absolute inset-[5px] flex flex-col items-center justify-center rounded-[18px] border bg-gradient-to-br ${accent} px-3 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]`}>
        <div className="grid h-8 w-8 place-items-center rounded-xl border border-black/10 bg-white/55 text-sm shadow-sm"><Icon /></div>
        <div className="mt-1 text-[clamp(10px,1.25cqmin,13px)] font-black leading-tight">{isChance ? 'کارت شانس' : 'کارت صندوق'}</div>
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
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-[#5a3d2b]/35 px-4" dir="rtl" onClick={onClose}>
      <div className="w-[min(94vw,760px)] rounded-[32px] border border-[#c79d76] bg-[linear-gradient(180deg,#fbf4ea_0%,#f0ddc4_100%)] p-5 shadow-[0_24px_60px_rgba(95,67,43,0.24)] backdrop-blur-xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-black text-[#5a3d2b]">معامله</div>
            <div className="mt-1 text-xs text-[#8b6b51]">فقط بازیکنِ در نوبت می‌تواند با یک بازیکن دیگر معامله کند.</div>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-2xl border border-[#d2b08e] bg-white/45 text-[#6b4c34]"><FaXmark /></button>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[220px_1fr]">
          <div className="space-y-3 rounded-[24px] border border-[#d4b390] bg-white/35 p-4">
            <label className="block text-xs font-black text-[#8b6b51]">طرف معامله</label>
            <select value={targetPlayerId ?? ''} onChange={(event) => setTargetPlayerId(Number(event.target.value))} className="w-full rounded-2xl border border-[#d1af8c] bg-white/70 px-3 py-3 text-sm text-[#5a3d2b] outline-none">
              {targets.map((player) => <option key={player.playerId} value={player.playerId}>بازیکن {player.playerId}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-[#8b6b51]">پولِ پیشنهادی
                <input value={offerCash} onChange={(event) => setOfferCash(event.target.value.replace(/[^\d]/g, ''))} className="mt-1 w-full rounded-2xl border border-[#d1af8c] bg-white/70 px-3 py-2 text-sm text-[#5a3d2b] outline-none" placeholder="0" />
              </label>
              <label className="text-xs text-[#8b6b51]">پولِ درخواستی
                <input value={requestCash} onChange={(event) => setRequestCash(event.target.value.replace(/[^\d]/g, ''))} className="mt-1 w-full rounded-2xl border border-[#d1af8c] bg-white/70 px-3 py-2 text-sm text-[#5a3d2b] outline-none" placeholder="0" />
              </label>
            </div>
            <button type="button" onClick={confirmTrade} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] px-4 py-3 text-sm font-black text-[#365235] active:scale-[0.99]">
              <FaHandshake />ثبت معامله
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[24px] border border-[#d4b390] bg-white/35 p-4">
              <div className="text-sm font-black text-[#5a3d2b]">دارایی‌های بازیکن {activePlayer.playerId}</div>
              <div className="mt-3 space-y-2 max-h-[42vh] overflow-auto pr-1 no-scrollbar">
                {myAssets.length === 0 ? <div className="rounded-2xl border border-dashed border-[#d0ae8a] p-3 text-xs text-[#8b6b51]">ملکی برای معامله ندارد.</div> : myAssets.map((asset) => (
                  <label key={asset.tileIndex} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#d4b390] bg-white/50 p-3 text-sm text-[#5a3d2b]">
                    <input type="checkbox" checked={offerPropertyIds.includes(asset.tileIndex)} onChange={() => toggleSelection(setOfferPropertyIds, asset.tileIndex)} className="mt-1" />
                    <div className="min-w-0 flex-1">
                      <div className="font-black whitespace-pre-line">{asset.name}</div>
                      <div className="mt-1 text-xs text-[#8b6b51]">اجاره {formatMoney(asset.currentRent)}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className="rounded-[24px] border border-[#d4b390] bg-white/35 p-4">
              <div className="text-sm font-black text-[#5a3d2b]">دارایی‌های بازیکن {targetPlayer?.playerId ?? '-'}</div>
              <div className="mt-3 space-y-2 max-h-[42vh] overflow-auto pr-1 no-scrollbar">
                {!targetPlayer || targetAssets.length === 0 ? <div className="rounded-2xl border border-dashed border-[#d0ae8a] p-3 text-xs text-[#8b6b51]">دارایی قابل معامله‌ای ندارد.</div> : targetAssets.map((asset) => (
                  <label key={asset.tileIndex} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#d4b390] bg-white/50 p-3 text-sm text-[#5a3d2b]">
                    <input type="checkbox" checked={requestPropertyIds.includes(asset.tileIndex)} onChange={() => toggleSelection(setRequestPropertyIds, asset.tileIndex)} className="mt-1" />
                    <div className="min-w-0 flex-1">
                      <div className="font-black whitespace-pre-line">{asset.name}</div>
                      <div className="mt-1 text-xs text-[#8b6b51]">اجاره {formatMoney(asset.currentRent)}</div>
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
  const [isRollLocked, setIsRollLocked] = useState(false);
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
  const auctionAwardSoundRef = useRef(null);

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
    const timedPendingTypes = new Set(['auction', 'auctionInvite', 'buy']);
    if (!timedPendingTypes.has(gameState.pending?.type) || !gameState.pending?.endsAt) return undefined;
    setAuctionNow(Date.now());
    const tickerId = window.setInterval(() => setAuctionNow(Date.now()), 250);
    const remaining = Math.max(0, gameState.pending.endsAt - Date.now());
    const timeoutId = window.setTimeout(() => {
      if (gameState.pending?.type === 'auctionInvite') {
        commitGameState(resolveAuctionInvitation(gameState));
        return;
      }
      if (gameState.pending?.type === 'auction') {
        commitGameState(finalizeAuction(gameState));
        return;
      }
      if (gameState.pending?.type === 'buy') {
        commitGameState(skipPendingProperty(gameState));
      }
    }, remaining + 20);
    return () => {
      window.clearInterval(tickerId);
      window.clearTimeout(timeoutId);
    };
  }, [gameState, gameState.pending?.type, gameState.pending?.endsAt]);

  useEffect(() => {
    const pending = gameState.pending;
    if (pending?.type !== 'auction' || pending.auctionStatus !== 'awarding' || !pending.awardedWinnerId) return;
    const signal = `${pending.tileIndex}-${pending.awardedWinnerId}-${pending.awardedAmount}-${pending.awardedAt || pending.endsAt}`;
    if (auctionAwardSoundRef.current === signal) return;
    auctionAwardSoundRef.current = signal;
    playAuctionWinSound();
    triggerStatusBurst(`بازیکن ${pending.awardedWinnerId} برنده مزایده شد!`, 'success');
  }, [gameState.pending?.type, gameState.pending?.auctionStatus, gameState.pending?.awardedWinnerId, gameState.pending?.awardedAt]);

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

  const playAuctionBidSound = () => {
    if (playBufferedSound('auctionBid', { volume: 0.22 })) return;
    synthTone([
      { from: 620, to: 820, duration: 0.11, peak: 0.026, type: 'triangle' },
      { from: 840, to: 1060, duration: 0.12, peak: 0.022, type: 'triangle', delay: 0.06 },
    ]);
  };

  const playAuctionWithdrawSound = () => {
    if (playBufferedSound('auctionWithdraw', { volume: 0.2 })) return;
    synthTone([
      { from: 460, to: 300, duration: 0.13, peak: 0.026, type: 'triangle' },
      { from: 330, to: 220, duration: 0.14, peak: 0.02, type: 'sine', delay: 0.06 },
    ]);
  };

  const playAuctionWinSound = () => {
    if (playBufferedSound('auctionWin', { volume: 0.25 })) return;
    synthTone([
      { from: 520, to: 760, duration: 0.12, peak: 0.032, type: 'triangle' },
      { from: 780, to: 1120, duration: 0.15, peak: 0.03, type: 'triangle', delay: 0.08 },
      { from: 1040, to: 1320, duration: 0.18, peak: 0.026, type: 'triangle', delay: 0.18 },
    ]);
  };

  const stopAnimations = () => {
    animationRefs.current.forEach((id) => window.clearTimeout(id));
    animationRefs.current = [];
    setSteppedOnTile(null);
    setIsPieceAnimating(false);
    setIsDiceRolling(false);
    setIsRollLocked(false);
  };

  const getDeckOriginRect = (deckType) => (deckType === 'chance' ? chanceDeckRef.current : chestDeckRef.current)?.getBoundingClientRect?.() || null;

  const triggerMoneyBursts = (previousState, nextState) => {
    const tileBurstSlots = {};
    const burstOffsets = [
      { x: 0, y: -18 },
      { x: 20, y: 14 },
      { x: -20, y: 14 },
      { x: 24, y: -10 },
      { x: -24, y: -10 },
    ];
    const changes = nextState.players.map((player, index) => {
      const prev = previousState.players[index];
      const delta = player.money - prev.money;
      if (!delta) return null;
      const tileIndex = player.position;
      const slot = tileBurstSlots[tileIndex] || 0;
      tileBurstSlots[tileIndex] = slot + 1;
      const offset = burstOffsets[slot % burstOffsets.length];
      return {
        id: `${player.playerId}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
        amount: delta,
        tileIndex,
        offsetX: offset.x,
        offsetY: offset.y + (delta > 0 ? -8 : 8),
      };
    }).filter(Boolean);

    if (!changes.length) return;
    setMoneyBursts((current) => [...current, ...changes]);
    const priority = changes.find((change) => change.amount < 0) || changes[0];
    playMoneySound(priority.amount);
    changes.forEach((change) => {
      const timeoutId = window.setTimeout(() => setMoneyBursts((current) => current.filter((entry) => entry.id !== change.id)), 2250);
      moneyBurstTimersRef.current.push(timeoutId);
    });
  };

  const triggerStatusBurst = (label, tone = 'notice') => {
    const burst = { id: `${label}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`, label, tone };
    setStatusBursts((current) => [...current, burst]);
    const timeoutId = window.setTimeout(() => setStatusBursts((current) => current.filter((entry) => entry.id !== burst.id)), 2000);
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
      setIsRollLocked(false);
      return;
    }

    setIsPieceAnimating(true);
    const stepDelay = viewport.width < 640 ? 214 : 242;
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
      setIsRollLocked(false);
    }, stepDelay * (path.length + 1));
    animationRefs.current.push(finalizeId);
  };

  const handleRollDice = async () => {
    if (isRollLocked || isDiceRolling || isPieceAnimating || gameState.pending || gameState.winnerId || gameState.phase !== 'awaitRoll') return;
    await ensureAudioContext();
    stopAnimations();
    setIsRollLocked(true);
    setIsDiceRolling(true);
    playDiceRollSound();
    const dice = [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
    const settleDelay = prefersReducedMotion ? 40 : (viewport.width < 640 ? 1260 : 1320);
    const postSettlePause = prefersReducedMotion ? 0 : 1060;
    const timerId = window.setTimeout(() => {
      setDiceValues(dice);
      setIsDiceRolling(false);
      const resolveAfterPauseId = window.setTimeout(() => {
        const outcome = applyRoll(gameState, dice);
        if (dice[0] === dice[1]) {
          playDoubleSound();
          triggerStatusBurst('جفت تاس!', 'success');
        }
        if (outcome.movementPath.length === 0) {
          setDisplayPositions(extractDisplayPositions(outcome.nextState.players));
          commitGameState(outcome.nextState);
          setIsRollLocked(false);
          return;
        }
        animateMovement(outcome.rolledPlayerId, outcome.movementPath, outcome.nextState);
      }, postSettlePause);
      animationRefs.current.push(resolveAfterPauseId);
    }, settleDelay);
    animationRefs.current.push(timerId);
  };

  const handleEndTurn = async () => {
    await ensureAudioContext();
    commitGameState(endTurn(gameState));
  };

  const handlePayJailBail = async () => {
    if (!activePlayer?.inJail || gameState.phase !== 'awaitRoll' || isRollLocked || isDiceRolling || isPieceAnimating) return;
    await ensureAudioContext();
    commitGameState(payJailBail(gameState));
  };

  const handlePrimaryAction = () => {
    if (gameState.phase === 'awaitRoll') {
      handleRollDice();
      return;
    }
    if (gameState.phase === 'awaitEndTurn' && !gameState.pending && !isPieceAnimating && !isDiceRolling && !isRollLocked) handleEndTurn();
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

  const handleAuctionJoin = async (playerId) => {
    await ensureAudioContext();
    const nextState = joinAuctionInvitation(gameState, playerId);
    if (nextState !== gameState) playBuyPromptSound();
    commitGameState(nextState);
  };

  const handleAuctionDecline = async (playerId) => {
    await ensureAudioContext();
    const nextState = declineAuctionInvitation(gameState, playerId);
    if (nextState !== gameState) playAuctionWithdrawSound();
    commitGameState(nextState);
  };

  const handleAuctionBid = async (playerId, amount) => {
    await ensureAudioContext();
    const previousHistoryLength = gameState.pending?.bidHistory?.length || 0;
    const nextState = submitAuctionBid(gameState, playerId, amount);
    const nextHistoryLength = nextState.pending?.bidHistory?.length || 0;
    if (nextHistoryLength > previousHistoryLength) playAuctionBidSound();
    commitGameState(nextState);
  };

  const handleAuctionWithdraw = async (playerId) => {
    await ensureAudioContext();
    const previousWithdrawnLength = gameState.pending?.withdrawnPlayerIds?.length || 0;
    const nextState = withdrawFromAuction(gameState, playerId);
    const nextWithdrawnLength = nextState.pending?.withdrawnPlayerIds?.length || 0;
    if (nextWithdrawnLength > previousWithdrawnLength) playAuctionWithdrawSound();
    commitGameState(nextState);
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

  const getBurstStyle = (burst) => {
    const { col, row } = getTilePosition(burst.tileIndex);
    return {
      left: `${((col - 0.5) / 11) * 100}%`,
      top: `${((row - 0.5) / 11) * 100}%`,
      '--burst-x': `${burst.offsetX || 0}px`,
      '--burst-y': `${burst.offsetY || 0}px`,
    };
  };

  const jailAttemptsRemaining = Math.max(0, 3 - (activePlayer?.jailTurns || 0));
  const activePlayerStatusText = activePlayer?.inJail
    ? `در زندان — ${jailAttemptsRemaining > 0 ? `${jailAttemptsRemaining} تلاش تا آزادی رایگان` : 'نوبت بعد رایگان آزاد می‌شود'}`
    : gameState.pending?.type === 'buy'
      ? 'تصمیم خرید این ملک را مشخص کن.'
      : gameState.pending?.type === 'auction'
        ? 'مزایده در جریان است.'
        : gameState.pending?.type === 'card'
          ? 'کارت رویداد در حال نمایش است.'
          : gameState.phase === 'awaitRoll'
            ? 'آماده‌ی پرتاب تاس'
            : gameState.phase === 'awaitEndTurn'
              ? (gameState.extraTurnQueued ? 'جفت آوردی؛ بعد از پایان نوبت دوباره بازی می‌کنی.' : 'می‌توانی معامله کنی یا نوبت را تمام کنی.')
              : gameState.lastAction;

  const primaryButtonLabel = gameState.winnerId
    ? `بازیکن ${gameState.winnerId} برنده شد`
    : isDiceRolling || isRollLocked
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
          ? 'برای شروع حرکت، تاس را از روی برد پرتاب کن.'
          : 'اکنون می‌توانی معامله کنی یا نوبت را تمام کنی.';

  const actionDisabled = isRollLocked || isDiceRolling || isPieceAnimating || Boolean(gameState.winnerId);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#ead7bf] text-[#5a3d2b] selection:bg-[#d7bea2]/50">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_14%,rgba(255,247,237,0.7),transparent_20%),radial-gradient(circle_at_82%_18%,rgba(234,203,170,0.42),transparent_24%),linear-gradient(180deg,#f4e4cf_0%,#ead4b6_55%,#e1c29b_100%)]" />
        <div className="absolute inset-x-0 top-0 h-28 bg-[linear-gradient(180deg,rgba(255,255,255,0.28),transparent)]" />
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
          className="w-[min(720px,100%)] rounded-[28px] border-2 px-4 py-3 shadow-[0_18px_40px_rgba(95,67,43,0.18)] bg-[linear-gradient(145deg,#fbf4ea_0%,#efdac0_100%)]"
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
                <div className="text-sm font-black text-[#5a3d2b]">بازیکن {activePlayer.playerId}</div>
                <div className="mt-1 truncate text-xs font-bold text-[#8b6b51]">{activePlayerStatusText}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold max-sm:w-full max-sm:justify-between">
              <div className="rounded-2xl border border-[#d2b18d] bg-white/55 px-3 py-2"><MoneyText amount={activePlayer.money} /></div>
              <div className="rounded-2xl border border-[#d2b18d] bg-white/45 px-3 py-2 text-[#6b503a]">تعداد دارایی: {activePlayer.propertyIds.length}</div>
              <div className="rounded-2xl border border-[#d2b18d] bg-white/45 px-3 py-2 text-[#6b503a]">{gameState.phase === 'awaitRoll' ? 'آماده پرتاب' : 'بعد از حرکت'}</div>
            </div>
          </div>
        </div>
      </div>

      <main className="relative z-10 flex h-full items-center justify-center px-2 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-[calc(env(safe-area-inset-top)+82px)] md:px-4 md:pt-[calc(env(safe-area-inset-top)+88px)]">
        <div className="relative flex items-center justify-center">
          <div
            ref={boardRef}
            className="relative grid rounded-[30px] bg-[#c79f74] p-[4px] shadow-[0_30px_80px_rgba(95,67,43,0.28)] md:rounded-[36px] md:p-2"
            style={{
              width: boardSize,
              height: boardSize,
              gridTemplateColumns: 'repeat(11, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(11, minmax(0, 1fr))',
              gap: viewport.width < 640 ? 2 : 4,
              backgroundImage: 'linear-gradient(180deg,#dfc29b 0%,#c89d71 28%,#d9bb94 54%,#b9875a 100%), repeating-linear-gradient(90deg, rgba(255,255,255,0.12) 0 10px, rgba(121,82,49,0.08) 10px 20px)',
            }}
          >
            <div className="col-start-2 col-end-11 row-start-2 row-end-11 relative overflow-hidden rounded-[22px] border border-[#7d5b3f]/35 bg-[radial-gradient(ellipse_at_center,#91ad83_0%,#6f8767_60%,#586c55_100%)] shadow-inner md:rounded-[28px]">
              <div className="absolute left-[7%] top-[10%] z-10"><CenterDeck ref={chanceDeckRef} type="chance" /></div>
              <div className="absolute right-[7%] top-[10%] z-10"><CenterDeck ref={chestDeckRef} type="chest" /></div>

              {moneyBursts.map((burst) => (
                <div key={burst.id} className={`pointer-events-none absolute z-30 text-sm font-black md:text-base ${burst.amount > 0 ? 'text-emerald-800' : 'text-rose-800'} animate-money-burst`} style={getBurstStyle(burst)}>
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

              <div className="absolute bottom-[8%] left-1/2 z-20 flex w-[min(56%,330px)] -translate-x-1/2 flex-col items-center rounded-[28px] border border-[#cfae8b] bg-[linear-gradient(180deg,#fbf4ea_0%,#edd8bc_100%)] px-4 py-4 shadow-[0_20px_50px_rgba(95,67,43,0.18)] backdrop-blur-xl md:px-5">
                {activePlayer.inJail && gameState.phase === 'awaitRoll' && !isRollLocked ? (
                  <div className="mb-3 w-full rounded-[22px] border border-[#b8cda5] bg-[linear-gradient(180deg,#eef6e5_0%,#dcebcf_100%)] p-3 text-[#4e693b]">
                    <div className="relative overflow-hidden rounded-[18px] border border-[#a9c295] bg-white/38 px-3 py-3">
                      <div className="pointer-events-none absolute -left-1 top-1/2 -translate-y-1/2 text-[64px] text-[#6e8f63]/[0.07]"><FaMoneyBillWave /></div>
                      <div className="relative">
                        <div className="text-xs font-black">آزادی از زندان با 50$</div>
                        <div className="mt-1 text-[10.5px] font-bold leading-5 text-[#6d845c]">یا برای جفت آوردن تاس تلاش کن. {jailAttemptsRemaining > 0 ? `${jailAttemptsRemaining} تلاش تا آزادی رایگان باقی مانده است.` : 'اگر این نوبت هم جفت نیاوری، نوبت بعد رایگان آزاد می‌شوی.'}</div>
                        <button
                          type="button"
                          onClick={handlePayJailBail}
                          disabled={activePlayer.money < JAIL_BAIL_AMOUNT || actionDisabled}
                          className={`mt-2 inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-[11px] font-black transition ${activePlayer.money < JAIL_BAIL_AMOUNT || actionDisabled ? 'cursor-not-allowed border-[#cad8bc] bg-white/35 text-[#92a483]' : 'border-[#9eb88a] bg-[linear-gradient(180deg,#fdfef9_0%,#eef5e4_100%)] text-[#466236] active:scale-[0.98]'}`}
                        >
                          <FaMoneyBillWave className="opacity-75" />
                          پرداخت 50$ و آزادی
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
                <div className="mt-2 flex items-center gap-6 md:gap-8">
                  <Dice3D value={diceValues[0]} rolling={isDiceRolling} size={viewport.width < 640 ? 50 : 66} />
                  <Dice3D value={diceValues[1]} rolling={isDiceRolling} size={viewport.width < 640 ? 50 : 66} />
                </div>
                <div className="mt-3 text-center text-[13px] font-bold text-[#8b6b51]">{diceValues[0]} + {diceValues[1]}</div>
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  disabled={actionDisabled || Boolean(gameState.pending)}
                  className={`mt-4 w-full rounded-2xl border-2 border-[#b9cda8] px-4 py-3 text-sm font-black shadow-lg transition md:text-base ${actionDisabled || gameState.pending ? 'cursor-not-allowed bg-[#ece1d2] text-[#9a856f]' : 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.985]'}`}
                >
                  {primaryButtonLabel}
                </button>
              </div>

              {gameState.pending?.type === 'buy' ? (
                <PendingPrompt
                  pendingTile={pendingTile}
                  pendingBuy={gameState.pending}
                  currentPlayer={activePlayer}
                  nowMs={auctionNow}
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
          <div className="rounded-[22px] border border-[#d1af8c] bg-[linear-gradient(180deg,#fbf6ee_0%,#f0e0ca_100%)] p-4 text-sm leading-7 text-[#6b503a]">
            <div>بازیکن فعلی: <span className="font-black text-[#5a3d2b]">{activePlayer.playerId}</span></div>
            <div>پول: <MoneyText amount={activePlayer.money} /></div>
            <div>عدد آخر: <span className="font-black text-[#5a3d2b]">{diceValues[0]} + {diceValues[1]}</span></div>
            <div className="mt-2 text-xs text-[#8b6b51]">{controlsMessage}</div>
          </div>

          <button type="button" onClick={() => setTradeOpen(true)} disabled={!canStartTrade(gameState) || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${canStartTrade(gameState) && !actionDisabled ? 'bg-[linear-gradient(180deg,#dbeaf1_0%,#c4dbe6_100%)] text-[#49606d] active:scale-[0.99]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}>
            <FaHandshake />معامله
          </button>

          <button type="button" onClick={handleEndTurn} disabled={gameState.phase !== 'awaitEndTurn' || Boolean(gameState.pending) || actionDisabled} className={`flex w-full items-center justify-center gap-2 rounded-[22px] px-4 py-4 text-sm font-black transition ${gameState.phase === 'awaitEndTurn' && !gameState.pending && !actionDisabled ? 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.99]' : 'cursor-not-allowed bg-[#e8dccb] text-[#a08873]'}`}>
            اتمام نوبت
          </button>

          <button type="button" onClick={handleNewGame} className="flex w-full items-center justify-center gap-2 rounded-[22px] border border-[#d1af8c] bg-[linear-gradient(180deg,#f3dfd8_0%,#e8c3bc_100%)] px-4 py-4 text-sm font-black text-[#70423b] transition active:scale-[0.99]">
            <FaRotateRight />بازی جدید
          </button>
        </div>
      </DrawerPanel>

      <TradeModal isOpen={tradeOpen} activePlayer={activePlayer} players={gameState.players} getAssetsForPlayer={getAssetsForPlayer} onClose={() => setTradeOpen(false)} onConfirm={handleTradeConfirm} />
      <AuctionInviteModal pendingInvite={gameState.pending?.type === 'auctionInvite' ? gameState.pending : null} players={gameState.players} nowMs={auctionNow} onJoin={handleAuctionJoin} onDecline={handleAuctionDecline} />
      <AuctionModal pendingAuction={gameState.pending?.type === 'auction' ? gameState.pending : null} players={gameState.players} nowMs={auctionNow} onBid={handleAuctionBid} onWithdraw={handleAuctionWithdraw} />
      <CardRevealModal card={cardReveal?.card || null} isOpen={Boolean(cardReveal)} onClose={handleCardRevealClose} originRect={cardReveal?.originRect || null} boardRect={boardRect} lockedUntil={cardReveal?.lockedUntil || 0} />
      <ModalTileInfo key={activeTile ? `${activeTile.type}-${activeTile.name}` : 'tile-empty'} tile={activeTile} isOpen={Boolean(activeTile)} onClose={() => { setActiveTile(null); setActiveTileRect(null); }} originRect={activeTileRect} boardRect={boardRect} />
    </div>
  );
}
