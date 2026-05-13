import { useEffect, useMemo, useRef, useState } from 'react';
import { FaBars, FaClock, FaGear, FaHouse, FaRectangleList, FaUsers } from 'react-icons/fa6';
import { boardData, getTilePosition } from './components/constants';
import CardRevealModal from './components/CardRevealModal';
import ModalTileInfo from './components/ModalTileInfo';
import GameBoard from './components/board/GameBoard.jsx';
import AuctionInviteModal from './components/modals/AuctionInviteModal.jsx';
import AuctionModal from './components/modals/AuctionModal.jsx';
import TradeModal from './components/modals/TradeModal.jsx';
import AssetsAccordion from './components/panels/AssetsAccordion.jsx';
import ControlsPanel from './components/panels/ControlsPanel.jsx';
import CurrentPlayerHud from './components/panels/CurrentPlayerHud.jsx';
import EventLog from './components/panels/EventLog.jsx';
import PlayerSummaryCard from './components/panels/PlayerSummaryCard.jsx';
import RulesPanel from './components/panels/RulesPanel.jsx';
import SettingsPanel from './components/panels/SettingsPanel.jsx';
import DrawerPanel from './components/ui/DrawerPanel.jsx';
import IconButton from './components/ui/IconButton.jsx';
import { AUDIO_SETTINGS_KEY, DEFAULT_AUDIO_SETTINGS, STORAGE_KEY, drawerLabels } from './config/gameUi.js';
import { applyRoll, buildOnTile, buyPendingProperty, canBuildOnTile, canStartTrade, createInitialGameState, declineAuctionInvitation, endTurn, executeTrade, finalizeAuction, getPlayerAssets, hydrateSavedState, joinAuctionInvitation, payJailBail, resetGame, resolveAuctionInvitation, resolvePendingCard, skipPendingProperty, startPendingPropertyAuction, submitAuctionBid, withdrawFromAuction } from './game/engine.js';
import { GAME_TIMERS_MS } from './game/rules.js';
import { useGameAudio } from './hooks/useGameAudio.js';
import { useSocketConnection } from './hooks/useSocketConnection.js';
import { extractDisplayPositions } from './utils/gameUi.js';

const getInitialState = () => {
  if (typeof window === 'undefined') return createInitialGameState({ playerCount: 4 });
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    return hydrateSavedState(parsed) || createInitialGameState({ playerCount: 4 });
  } catch {
    return createInitialGameState({ playerCount: 4 });
  }
};

const clampVolume = (value, fallback = 1) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(0, Math.min(1, numeric));
};

const normalizeAudioSettings = (settings = {}) => ({
  sfxVolume: clampVolume(settings.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
  musicVolume: clampVolume(settings.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
});

const getInitialAudioSettings = () => {
  if (typeof window === 'undefined') return DEFAULT_AUDIO_SETTINGS;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(AUDIO_SETTINGS_KEY) || 'null');
    return normalizeAudioSettings({ ...DEFAULT_AUDIO_SETTINGS, ...(parsed || {}) });
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
};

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
  const [seenLogCount, setSeenLogCount] = useState(() => initialGameRef.current.log?.length || 0);
  const [audioSettings, setAudioSettings] = useState(getInitialAudioSettings);
  const [viewport, setViewport] = useState(() => ({ width: typeof window !== 'undefined' ? window.innerWidth : 1280, height: typeof window !== 'undefined' ? window.innerHeight : 820 }));
  const [cardReveal, setCardReveal] = useState(null);
  const [moneyBursts, setMoneyBursts] = useState([]);
  const [statusBursts, setStatusBursts] = useState([]);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [auctionNow, setAuctionNow] = useState(() => Date.now());
  const [turnActionDeadline, setTurnActionDeadline] = useState(null);
  const socketStatus = useSocketConnection();

  const boardRef = useRef(null);
  const chanceDeckRef = useRef(null);
  const chestDeckRef = useRef(null);
  const animationRefs = useRef([]);
  const moneyBurstTimersRef = useRef([]);
  const statusBurstTimersRef = useRef([]);
  const auctionAwardSoundRef = useRef(null);
  const urgentTickSignalRef = useRef(null);

  const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const { ensureAudioContext, playStepTick, playDiceRollSound, playDoubleSound, playBuyPromptSound, playCardRevealSound, playMoneySound, playJailSound, playAuctionBidSound, playAuctionWithdrawSound, playAuctionWinSound, playAutoRollSound, playAutoEndTurnSound, playPurchaseSkipSound, playTimerTickSound, stopTimerTickSound } = useGameAudio(prefersReducedMotion, { sfxVolume: audioSettings.sfxVolume });
  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const pendingTile = gameState.pending?.tileIndex !== undefined ? boardData[gameState.pending.tileIndex] : null;
  const alivePlayers = useMemo(() => gameState.players.filter((player) => !player.bankrupt), [gameState.players]);
  const currentAssets = useMemo(() => getPlayerAssets(gameState, activePlayer?.playerId), [gameState, activePlayer?.playerId]);
  const getAssetsForPlayer = (playerId) => getPlayerAssets(gameState, playerId);

  useEffect(() => { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState)); }, [gameState]);

  useEffect(() => {
    window.localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(audioSettings));
  }, [audioSettings]);

  useEffect(() => {
    const logLength = gameState.log?.length || 0;
    if (openDrawer === 'log') {
      setSeenLogCount(logLength);
      return;
    }
    setSeenLogCount((current) => Math.min(current, logLength));
  }, [gameState.log?.length, openDrawer]);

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
    if (isPieceAnimating) return undefined;
    const syncPositionsId = window.setTimeout(() => {
      setDisplayPositions(extractDisplayPositions(gameState.players));
    }, 0);
    return () => window.clearTimeout(syncPositionsId);
  }, [gameState.players, isPieceAnimating]);

  useEffect(() => () => {
    animationRefs.current.forEach((id) => window.clearTimeout(id));
    moneyBurstTimersRef.current.forEach((id) => window.clearTimeout(id));
    statusBurstTimersRef.current.forEach((id) => window.clearTimeout(id));
    stopTimerTickSound();
  // Cleanup only runs on unmount; refs inside the sound helper stay valid.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timedPendingTypes = new Set(['auction', 'auctionInvite', 'buy']);
    if (!timedPendingTypes.has(gameState.pending?.type) || !gameState.pending?.endsAt) return undefined;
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
        stopUrgentTimerSound();
        ensureAudioContext().then(() => playPurchaseSkipSound());
        commitGameState(skipPendingProperty(gameState));
      }
    }, remaining + 20);
    return () => window.clearTimeout(timeoutId);
  // commitGameState intentionally uses the current render state for local prototype side effects.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState, gameState.pending?.type, gameState.pending?.endsAt]);

  useEffect(() => {
    const shouldTick = Boolean(gameState.pending?.endsAt || turnActionDeadline?.endsAt);
    if (!shouldTick) return undefined;
    const syncNowId = window.setTimeout(() => setAuctionNow(Date.now()), 0);
    const tickerId = window.setInterval(() => setAuctionNow(Date.now()), 250);
    return () => {
      window.clearTimeout(syncNowId);
      window.clearInterval(tickerId);
    };
  }, [gameState.pending?.endsAt, turnActionDeadline?.endsAt]);

  useEffect(() => {
    const activeTimers = [];
    if (gameState.pending?.endsAt) {
      const isAuctionAwarding = gameState.pending.type === 'auction' && gameState.pending.auctionStatus === 'awarding';
      const shouldWarnForPending = ['buy', 'auctionInvite', 'auction'].includes(gameState.pending.type) && !isAuctionAwarding;
      if (shouldWarnForPending) {
        activeTimers.push({
          key: `pending-${gameState.pending.type}-${gameState.pending.endsAt}`,
          remainingMs: Math.max(0, gameState.pending.endsAt - auctionNow),
        });
      }
    }
    if (turnActionDeadline?.endsAt) {
      activeTimers.push({
        key: `turn-${turnActionDeadline.type}-${turnActionDeadline.endsAt}`,
        remainingMs: Math.max(0, turnActionDeadline.endsAt - auctionNow),
      });
    }
    const urgentTimer = activeTimers.find((timer) => timer.remainingMs > 0 && timer.remainingMs <= 5000);
    if (!urgentTimer) {
      urgentTickSignalRef.current = null;
      stopTimerTickSound();
      return;
    }
    if (urgentTickSignalRef.current === urgentTimer.key) return;
    urgentTickSignalRef.current = urgentTimer.key;
    stopTimerTickSound();
    ensureAudioContext().then(() => playTimerTickSound());
  // Timer warning sound is a 5-second countdown clip; it should start once when a timer enters the final 5 seconds.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auctionNow, gameState.pending?.type, gameState.pending?.auctionStatus, gameState.pending?.endsAt, turnActionDeadline?.type, turnActionDeadline?.endsAt]);

  useEffect(() => {
    const pending = gameState.pending;
    if (pending?.type !== 'auction' || pending.auctionStatus !== 'awarding' || !pending.awardedWinnerId) return;
    const signal = `${pending.tileIndex}-${pending.awardedWinnerId}-${pending.awardedAmount}-${pending.awardedAt || pending.endsAt}`;
    if (auctionAwardSoundRef.current === signal) return;
    auctionAwardSoundRef.current = signal;
    playAuctionWinSound();
    triggerStatusBurst(`بازیکن ${pending.awardedWinnerId} برنده مزایده شد!`, 'success');
  // Sound helpers are intentionally read from the current render; the signal prevents duplicate playback.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.pending?.type, gameState.pending?.auctionStatus, gameState.pending?.awardedWinnerId, gameState.pending?.awardedAt]);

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

  function triggerStatusBurst(label, tone = 'notice') {
    const burst = { id: `${label}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`, label, tone };
    setStatusBursts((current) => [...current, burst]);
    const timeoutId = window.setTimeout(() => setStatusBursts((current) => current.filter((entry) => entry.id !== burst.id)), 2000);
    statusBurstTimersRef.current.push(timeoutId);
  }

  function stopUrgentTimerSound() {
    urgentTickSignalRef.current = null;
    stopTimerTickSound();
  }

  function commitGameState(nextState) {
    triggerMoneyBursts(gameState, nextState);
    const newlyJailed = nextState.players.find((player, index) => player.inJail && !gameState.players[index]?.inJail);
    if (newlyJailed) {
      playJailSound();
      triggerStatusBurst(`بازیکن ${newlyJailed.playerId} زندانی شد`, 'jail');
    }
    if (nextState.pending?.type === 'buy' && gameState.pending?.type !== 'buy') playBuyPromptSound();
    if (nextState.lastCard && nextState.cardRevealSeq !== gameState.cardRevealSeq) {
      playCardRevealSound();
      const cardAutoCloseAt = Date.now() + GAME_TIMERS_MS.cardRevealAutoClose;
      setCardReveal({
        seq: nextState.cardRevealSeq,
        card: nextState.lastCard,
        originRect: getDeckOriginRect(nextState.lastCard.deckType),
        autoCloseAt: cardAutoCloseAt,
      });
    }
    setGameState(nextState);
  }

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

  const handleRollDice = async (options = {}) => {
    const isAuto = Boolean(options?.isAuto);
    if (isRollLocked || isDiceRolling || isPieceAnimating || gameState.pending || gameState.winnerId || gameState.phase !== 'awaitRoll') return;
    await ensureAudioContext();
    stopUrgentTimerSound();
    stopAnimations();
    const dice = [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
    setDiceValues(dice);
    setIsRollLocked(true);
    setIsDiceRolling(true);
    if (isAuto) {
      playAutoRollSound();
      triggerStatusBurst('تاس خودکار', 'warning');
    }
    playDiceRollSound();
    const settleDelay = prefersReducedMotion ? 40 : 3000;
    const timerId = window.setTimeout(() => {
      setIsDiceRolling(false);
      const outcome = applyRoll(gameState, dice, { isAuto });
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
    }, settleDelay);
    animationRefs.current.push(timerId);
  };

  const handleEndTurn = async (options = {}) => {
    const isAuto = Boolean(options?.isAuto);
    await ensureAudioContext();
    stopUrgentTimerSound();
    if (isAuto) {
      playAutoEndTurnSound();
      setTradeOpen(false);
      triggerStatusBurst('پایان خودکار نوبت', 'warning');
    }
    commitGameState(endTurn(gameState, { isAuto }));
  };

  const handlePayJailBail = async () => {
    if (!activePlayer?.inJail || gameState.phase !== 'awaitRoll' || isRollLocked || isDiceRolling || isPieceAnimating) return;
    await ensureAudioContext();
    commitGameState(payJailBail(gameState));
  };

  const handleSkipPending = async () => {
    if (gameState.pending?.type !== 'buy') return;
    await ensureAudioContext();
    stopUrgentTimerSound();
    playPurchaseSkipSound();
    commitGameState(skipPendingProperty(gameState));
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
    setTurnActionDeadline(null);
    setSeenLogCount(nextState.log?.length || 0);
    stopTimerTickSound();
  };

  const updateAudioSettings = (updates) => {
    setAudioSettings((current) => normalizeAudioSettings({ ...current, ...updates }));
  };

  const resetAudioSettings = () => {
    setAudioSettings(DEFAULT_AUDIO_SETTINGS);
    stopTimerTickSound();
  };

  useEffect(() => {
    const timerType = !gameState.pending && !gameState.winnerId && !isRollLocked && !isDiceRolling && !isPieceAnimating
      ? gameState.phase === 'awaitRoll'
        ? 'rollDice'
        : gameState.phase === 'awaitEndTurn'
          ? 'endTurn'
          : null
      : null;

    if (!timerType) {
      setTurnActionDeadline(null);
      return undefined;
    }

    const durationMs = GAME_TIMERS_MS[timerType];
    const endsAt = Date.now() + durationMs;
    setTurnActionDeadline({ type: timerType, durationMs, endsAt });

    const timeoutId = window.setTimeout(() => {
      if (timerType === 'rollDice') {
        handleRollDice({ isAuto: true });
        return;
      }
      if (timerType === 'endTurn') handleEndTurn({ isAuto: true });
    }, durationMs + 20);

    return () => window.clearTimeout(timeoutId);
  // The timer is recreated whenever the local turn state changes; handlers intentionally use the matching render state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState, isRollLocked, isDiceRolling, isPieceAnimating]);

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
    stopUrgentTimerSound();
    const nextState = joinAuctionInvitation(gameState, playerId);
    if (nextState !== gameState) playBuyPromptSound();
    commitGameState(nextState);
  };

  const handleAuctionDecline = async (playerId) => {
    await ensureAudioContext();
    stopUrgentTimerSound();
    const nextState = declineAuctionInvitation(gameState, playerId);
    if (nextState !== gameState) playAuctionWithdrawSound();
    commitGameState(nextState);
  };

  const handleAuctionBid = async (playerId, amount) => {
    await ensureAudioContext();
    stopUrgentTimerSound();
    const previousHistoryLength = gameState.pending?.bidHistory?.length || 0;
    const nextState = submitAuctionBid(gameState, playerId, amount);
    const nextHistoryLength = nextState.pending?.bidHistory?.length || 0;
    if (nextHistoryLength > previousHistoryLength) playAuctionBidSound();
    commitGameState(nextState);
  };

  const handleAuctionWithdraw = async (playerId) => {
    await ensureAudioContext();
    stopUrgentTimerSound();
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

  const unreadLogCount = Math.max(0, (gameState.log?.length || 0) - seenLogCount);

  const drawerButtonGroups = [
    {
      positionClass: 'left-3 md:left-4 top-[calc(env(safe-area-inset-top)+12px)]',
      tooltipSide: 'right',
      items: [
        { key: 'players', label: 'بازیکن‌ها', icon: <FaUsers />, badge: alivePlayers.length },
        { key: 'assets', label: 'دارایی‌ها', icon: <FaHouse />, badge: currentAssets.length || null },
        { key: 'log', label: 'رویدادها', icon: <FaRectangleList />, badge: unreadLogCount },
      ],
    },
    {
      positionClass: 'right-3 md:right-4 top-[calc(env(safe-area-inset-top)+12px)]',
      tooltipSide: 'left',
      items: [
        { key: 'controls', label: 'کنترل', icon: <FaBars /> },
        { key: 'rules', label: 'قوانین', icon: <FaClock /> },
        { key: 'settings', label: 'تنظیمات', icon: <FaGear /> },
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

  const turnTimer = useMemo(() => {
    if (!turnActionDeadline?.endsAt) return null;
    const remainingMs = Math.max(0, turnActionDeadline.endsAt - auctionNow);
    return {
      ...turnActionDeadline,
      remainingMs,
      secondsLeft: Math.ceil(remainingMs / 1000),
      progress: Math.max(0, Math.min(100, (remainingMs / turnActionDeadline.durationMs) * 100)),
    };
  }, [auctionNow, turnActionDeadline]);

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
            <IconButton key={item.key} icon={item.icon} label={item.label} badge={item.badge} tooltipSide={group.tooltipSide} isActive={openDrawer === item.key} onClick={() => setOpenDrawer((current) => (current === item.key ? null : item.key))} />
          ))}
        </div>
      ))}

      <CurrentPlayerHud activePlayer={activePlayer} phase={gameState.phase} statusText={activePlayerStatusText} />

      <GameBoard
        boardRef={boardRef}
        chanceDeckRef={chanceDeckRef}
        chestDeckRef={chestDeckRef}
        boardSize={boardSize}
        viewport={viewport}
        moneyBursts={moneyBursts}
        statusBursts={statusBursts}
        getBurstStyle={getBurstStyle}
        diceValues={diceValues}
        isDiceRolling={isDiceRolling}
        isRollLocked={isRollLocked}
        handlePrimaryAction={handlePrimaryAction}
        handlePayJailBail={handlePayJailBail}
        actionDisabled={actionDisabled}
        primaryButtonLabel={primaryButtonLabel}
        gameState={gameState}
        pendingTile={pendingTile}
        activePlayer={activePlayer}
        boardRect={boardRect}
        auctionNow={auctionNow}
        onBuyPending={() => {
          stopUrgentTimerSound();
          commitGameState(buyPendingProperty(gameState));
        }}
        onSkipPending={handleSkipPending}
        onStartAuction={() => {
          stopUrgentTimerSound();
          commitGameState(startPendingPropertyAuction(gameState));
        }}
        displayPositions={displayPositions}
        steppedOnTile={steppedOnTile}
        handleTileOpen={handleTileOpen}
        jailAttemptsRemaining={jailAttemptsRemaining}
        turnTimer={turnTimer}
      />

      <DrawerPanel title={drawerLabels.players} open={openDrawer === 'players'} onClose={() => setOpenDrawer(null)} position="left">
        <div className="space-y-3">{gameState.players.map((player) => <PlayerSummaryCard key={player.playerId} player={player} isCurrent={player.playerId === activePlayer.playerId} />)}</div>
      </DrawerPanel>

      <DrawerPanel title={drawerLabels.assets} open={openDrawer === 'assets'} onClose={() => setOpenDrawer(null)} position="left">
        <AssetsAccordion players={gameState.players} getAssetsForPlayer={getAssetsForPlayer} onBuild={handleBuild} activePlayerId={activePlayer.playerId} />
      </DrawerPanel>

      <DrawerPanel title={drawerLabels.log} open={openDrawer === 'log'} onClose={() => setOpenDrawer(null)} position="left">
        <EventLog entries={gameState.log} players={gameState.players} />
      </DrawerPanel>

      <DrawerPanel title={drawerLabels.controls} open={openDrawer === 'controls'} onClose={() => setOpenDrawer(null)} position="right">
        <ControlsPanel
          controlsMessage={controlsMessage}
          canTrade={canStartTrade(gameState)}
          actionDisabled={actionDisabled}
          hasPending={Boolean(gameState.pending)}
          phase={gameState.phase}
          onTradeOpen={() => setTradeOpen(true)}
          onEndTurn={handleEndTurn}
          onNewGame={handleNewGame}
          playerCount={alivePlayers.length}
        />
      </DrawerPanel>

      <DrawerPanel title={drawerLabels.rules} open={openDrawer === 'rules'} onClose={() => setOpenDrawer(null)} position="right">
        <RulesPanel playerCount={alivePlayers.length} />
      </DrawerPanel>

      <DrawerPanel title={drawerLabels.settings} open={openDrawer === 'settings'} onClose={() => setOpenDrawer(null)} position="right">
        <SettingsPanel audioSettings={audioSettings} onAudioSettingsChange={updateAudioSettings} onResetAudioSettings={resetAudioSettings} socketStatus={socketStatus} />
      </DrawerPanel>

      <TradeModal isOpen={tradeOpen} activePlayer={activePlayer} players={gameState.players} getAssetsForPlayer={getAssetsForPlayer} onClose={() => setTradeOpen(false)} onConfirm={handleTradeConfirm} />
      <AuctionInviteModal pendingInvite={gameState.pending?.type === 'auctionInvite' ? gameState.pending : null} players={gameState.players} nowMs={auctionNow} onJoin={handleAuctionJoin} onDecline={handleAuctionDecline} />
      <AuctionModal pendingAuction={gameState.pending?.type === 'auction' ? gameState.pending : null} players={gameState.players} nowMs={auctionNow} onBid={handleAuctionBid} onWithdraw={handleAuctionWithdraw} />
      <CardRevealModal card={cardReveal?.card || null} isOpen={Boolean(cardReveal)} onClose={handleCardRevealClose} originRect={cardReveal?.originRect || null} boardRect={boardRect} autoCloseAt={cardReveal?.autoCloseAt || 0} />
      <ModalTileInfo key={activeTile ? `${activeTile.type}-${activeTile.name}` : 'tile-empty'} tile={activeTile} isOpen={Boolean(activeTile)} onClose={() => { setActiveTile(null); setActiveTileRect(null); }} originRect={activeTileRect} boardRect={boardRect} />
    </div>
  );
}
