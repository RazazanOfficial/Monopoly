import { ALL_TOKENS, PLAYER_COUNTS, STARTING_MONEY, PASS_GO_AMOUNT, JAIL_POSITION, getTokenTheme } from './tokens.js';
import { boardData, boardLength, getGroupTileIndexes } from './board.js';
import { chanceCards, chestCards } from './cards.js';
import { GAME_TIMERS_MS } from './rules.js';

const AUCTION_OPENING_BID = 10;
const AUCTION_JOIN_DURATION_MS = GAME_TIMERS_MS.auctionInvite;
const AUCTION_DURATION_MS = GAME_TIMERS_MS.auctionBid;
const AUCTION_AWARD_DISPLAY_MS = GAME_TIMERS_MS.auctionAwardDisplay;
const BUY_PROMPT_DURATION_MS = GAME_TIMERS_MS.buyPrompt;
const JAIL_BAIL_AMOUNT = 50;
const JAIL_FREE_RELEASE_AFTER_FAILED_ROLLS = 3;

const createPlayer = (token, playerId) => ({
  playerId,
  tokenId: token.id,
  img: token.img,
  name: token.name,
  position: 0,
  money: STARTING_MONEY,
  propertyIds: [],
  bankrupt: false,
  inJail: false,
  jailTurns: 0,
  theme: getTokenTheme(token.id),
});

const inferPlayerId = (text) => {
  const match = text.match(/بازیکن\s*(\d+)/);
  return match ? Number(match[1]) : null;
};

const DEFAULT_LOG_REASONS = {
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

const getDefaultLogReason = (tone = 'neutral') => DEFAULT_LOG_REASONS[tone] || 'رویداد';

const createLogEntry = (text, tone = 'neutral', meta = {}) => ({
  id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  text,
  tone,
  at: meta.at || Date.now(),
  playerId: meta.playerId ?? inferPlayerId(text),
  targetPlayerId: typeof meta.targetPlayerId === 'number' ? meta.targetPlayerId : null,
  moneyDelta: typeof meta.moneyDelta === 'number' ? meta.moneyDelta : null,
  moneyAmount: typeof meta.moneyAmount === 'number' ? meta.moneyAmount : (typeof meta.moneyDelta === 'number' ? Math.abs(meta.moneyDelta) : null),
  reason: meta.reason || getDefaultLogReason(tone),
});

const appendLog = (state, entry) => {
  state.log = [entry, ...(state.log || [])];
  state.lastAction = entry.text;
};

const cloneState = (state) => structuredClone(state);

const getNextActivePlayerIndex = (players, currentIndex) => {
  let nextIndex = currentIndex;
  for (let step = 0; step < players.length; step += 1) {
    nextIndex = (nextIndex + 1) % players.length;
    if (!players[nextIndex].bankrupt) return nextIndex;
  }
  return currentIndex;
};

const getActivePlayers = (players) => players.filter((player) => !player.bankrupt);

const maybeDeclareWinner = (state) => {
  const activePlayers = getActivePlayers(state.players);
  if (activePlayers.length === 1) {
    state.winnerId = activePlayers[0].playerId;
    state.pending = null;
    state.phase = 'finished';
    appendLog(state, createLogEntry(`بازیکن ${activePlayers[0].playerId} برنده بازی شد.`, 'success', { playerId: activePlayers[0].playerId }));
  }
};

const currentPlayer = (state) => state.players[state.currentPlayerIndex];

const createBuyPending = (tileIndex, playerId, price, options = {}) => ({
  type: 'buy',
  tileIndex,
  playerId,
  price,
  auctionDisabled: Boolean(options.auctionDisabled),
  durationMs: BUY_PROMPT_DURATION_MS,
  endsAt: Date.now() + BUY_PROMPT_DURATION_MS,
});

const getTileState = (state, tileIndex) => state.ownership[tileIndex] || { ownerPlayerId: null, houses: 0, hotel: false };

const setTileState = (state, tileIndex, next) => {
  state.ownership[tileIndex] = { ...getTileState(state, tileIndex), ...next };
};

const ownsFullGroup = (state, playerId, group) => {
  const indexes = getGroupTileIndexes(group);
  return indexes.length > 0 && indexes.every((index) => getTileState(state, index).ownerPlayerId === playerId);
};

const getBuildLevel = (tileState) => (tileState.hotel ? 4 : tileState.houses);

const getRentAmount = (state, tileIndex, diceSum = 0) => {
  const tile = boardData[tileIndex];
  const tileState = getTileState(state, tileIndex);
  const ownerId = tileState.ownerPlayerId;
  if (!ownerId) return 0;

  if (tile.type === 'property') {
    const level = getBuildLevel(tileState);
    if (level > 0) return tile.rentTable[level];
    const ownsSet = ownsFullGroup(state, ownerId, tile.group);
    return ownsSet ? tile.rentTable[0] * 2 : tile.rentTable[0];
  }

  if (tile.type === 'railroad') {
    const count = boardData.filter((entry, index) => entry.type === 'railroad' && getTileState(state, index).ownerPlayerId === ownerId).length;
    return tile.rentTable[Math.max(0, count - 1)] || tile.rentTable[0];
  }

  if (tile.type === 'utility') {
    const count = boardData.filter((entry, index) => entry.type === 'utility' && getTileState(state, index).ownerPlayerId === ownerId).length;
    return diceSum * (count >= 2 ? 10 : 4);
  }

  return 0;
};

const getOwnerLandingReward = (tile, tileState) => {
  if (tile?.type !== 'property') return 0;
  if (tileState.hotel) return tile.hotelProfit || (tile.houseCost * 4);
  if (tileState.houses > 0) return (tile.houseProfit || tile.houseCost || 0) * tileState.houses;
  return 0;
};

const getAuctionLeader = (pending, players) => {
  if (!pending || pending.type !== 'auction') return { currentBid: 0, highestBidderId: null };
  const withdrawn = new Set(pending.withdrawnPlayerIds || []);
  const history = [...(pending.bidHistory || [])]
    .filter((entry) => !withdrawn.has(entry.playerId) && players.some((player) => player.playerId === entry.playerId && !player.bankrupt))
    .sort((a, b) => a.amount - b.amount || a.at - b.at);
  const best = history.at(-1);
  return best ? { currentBid: best.amount, highestBidderId: best.playerId } : { currentBid: 0, highestBidderId: null };
};


const getAuctionOpeningBid = (tile) => {
  const basePrice = Number(tile?.price) || AUCTION_OPENING_BID + 10;
  return Math.max(1, basePrice - 10);
};

const getAuctionActivePlayerIds = (pending, players) => {
  if (!pending || pending.type !== 'auction') return [];
  const withdrawn = new Set(pending.withdrawnPlayerIds || []);
  return (pending.eligiblePlayerIds || []).filter((playerId) => {
    const player = players.find((entry) => entry.playerId === playerId);
    return player && !player.bankrupt && !withdrawn.has(playerId);
  });
};

const announceAuctionAward = (state) => {
  const pending = state.pending;
  if (!pending || pending.type !== 'auction') return false;
  if (pending.auctionStatus === 'awarding') return true;

  const leader = getAuctionLeader(pending, state.players);
  const winner = state.players.find((player) => player.playerId === leader.highestBidderId && !player.bankrupt);
  const amount = leader.currentBid;
  if (!winner || !leader.highestBidderId || !amount || winner.money < amount) return false;

  pending.currentBid = amount;
  pending.highestBidderId = leader.highestBidderId;
  pending.auctionStatus = 'awarding';
  pending.awardedWinnerId = leader.highestBidderId;
  pending.awardedAmount = amount;
  pending.awardedAt = Date.now();
  pending.endsAt = Date.now() + AUCTION_AWARD_DISPLAY_MS;

  const tile = boardData[pending.tileIndex];
  appendLog(state, createLogEntry(`بازیکن ${leader.highestBidderId} مزایده‌ی ${tile.name.replace(/\n/g, ' ')} را با ${amount}$ برد.`, 'success', { playerId: leader.highestBidderId, moneyAmount: amount, reason: 'برد مزایده' }));
  return true;
};

const restoreBuyPromptAfterAuctionInvite = (state, pending, reasonText = null) => {
  const tile = boardData[pending.tileIndex];
  state.pending = createBuyPending(pending.tileIndex, pending.initiatedByPlayerId, tile.price, { auctionDisabled: true });
  state.phase = 'awaitEndTurn';
  if (reasonText) appendLog(state, createLogEntry(reasonText, 'notice', { playerId: pending.initiatedByPlayerId }));
  return state;
};

const createAuctionFromInvite = (state) => {
  const pending = state.pending;
  if (!pending || pending.type !== 'auctionInvite') return state;

  const joinedPlayerIds = (pending.joinedPlayerIds || []).filter((playerId) => {
    const player = state.players.find((entry) => entry.playerId === playerId);
    return player && !player.bankrupt && player.money >= pending.openingBid;
  });

  const tile = boardData[pending.tileIndex];
  if (joinedPlayerIds.length <= 1) {
    const onlyInitiatorJoined = joinedPlayerIds.length === 1 && joinedPlayerIds[0] === pending.initiatedByPlayerId;
    return restoreBuyPromptAfterAuctionInvite(
      state,
      pending,
      onlyInitiatorJoined
        ? `بازیکن دیگری وارد مزایده‌ی ${tile.name.replace(/\n/g, ' ')} نشد؛ فرصت خرید برای بازیکن ${pending.initiatedByPlayerId} دوباره فعال شد.`
        : `مزایده‌ی ${tile.name.replace(/\n/g, ' ')} بدون شرکت‌کننده کافی لغو شد.`,
    );
  }

  const initiatorPlayer = state.players.find((player) => player.playerId === pending.initiatedByPlayerId && !player.bankrupt);
  const initiatorCanLead = Boolean(initiatorPlayer && joinedPlayerIds.includes(pending.initiatedByPlayerId) && initiatorPlayer.money >= pending.openingBid);
  const initialBidHistory = initiatorCanLead
    ? [{ playerId: pending.initiatedByPlayerId, amount: pending.openingBid, at: Date.now() }]
    : [];

  state.pending = {
    type: 'auction',
    tileIndex: pending.tileIndex,
    initiatedByPlayerId: pending.initiatedByPlayerId,
    openingBid: pending.openingBid,
    currentBid: initiatorCanLead ? pending.openingBid : 0,
    highestBidderId: initiatorCanLead ? pending.initiatedByPlayerId : null,
    eligiblePlayerIds: joinedPlayerIds,
    withdrawnPlayerIds: [],
    bidHistory: initialBidHistory,
    durationMs: AUCTION_DURATION_MS,
    endsAt: Date.now() + AUCTION_DURATION_MS,
    auctionStatus: 'bidding',
  };
  state.phase = 'awaitEndTurn';
  appendLog(state, createLogEntry(`مزایده‌ی ${tile.name.replace(/\n/g, ' ')} با ${joinedPlayerIds.length} بازیکن شروع شد.`, 'auction', { playerId: pending.initiatedByPlayerId }));
  return state;
};

const maybeResolveAuctionInvite = (state) => {
  const pending = state.pending;
  if (!pending || pending.type !== 'auctionInvite') return state;
  const joined = new Set(pending.joinedPlayerIds || []);
  const declined = new Set(pending.declinedPlayerIds || []);
  const everyoneDecided = (pending.candidatePlayerIds || []).every((playerId) => joined.has(playerId) || declined.has(playerId));
  return everyoneDecided ? createAuctionFromInvite(state) : state;
};

const createPlayerPaymentLog = (fromPlayerId, toPlayerId, amount, reason = 'پرداخت') =>
  createLogEntry(`بازیکن ${fromPlayerId} به بازیکن ${toPlayerId} بابت ${reason} ${amount}$ پول داد.`, 'payment', {
    playerId: fromPlayerId,
    targetPlayerId: toPlayerId,
    moneyDelta: -amount,
    moneyAmount: amount,
    reason,
  });

const buildMovementPathBetween = (startIndex, endIndex, { allowPassGoReward = false, steps = null } = {}) => {
  if (startIndex === endIndex && !steps) return [];
  const path = [];
  if (typeof steps === 'number' && steps < 0) {
    for (let step = 1; step <= Math.abs(steps); step += 1) path.push((startIndex - step + boardLength) % boardLength);
    return path;
  }

  let cursor = startIndex;
  while (cursor !== endIndex) {
    cursor = (cursor + 1) % boardLength;
    path.push(cursor);
    if (!allowPassGoReward && cursor === 0 && endIndex !== 0) break;
  }
  return path;
};

const transferMoney = (state, fromPlayerId, toPlayerId, amount, reason = 'پرداخت') => {
  const from = state.players.find((player) => player.playerId === fromPlayerId);
  const to = state.players.find((player) => player.playerId === toPlayerId);
  if (!from || !to || amount <= 0) return;
  from.money -= amount;
  to.money += amount;
  appendLog(state, createPlayerPaymentLog(fromPlayerId, toPlayerId, amount, reason));
};

const sendPlayerToJail = (state, playerId, reasonText) => {
  const player = state.players.find((entry) => entry.playerId === playerId);
  if (!player) return;
  player.position = JAIL_POSITION;
  player.inJail = true;
  player.jailTurns = 0;
  appendLog(state, createLogEntry(reasonText, 'jail', { playerId, reason: 'زندان' }));
};

const releasePlayerFromJail = (player) => {
  player.inJail = false;
  player.jailTurns = 0;
};

const applyRepairs = (state, playerId, houseCost, hotelCost) => {
  const player = state.players.find((entry) => entry.playerId === playerId);
  if (!player) return 0;
  const total = player.propertyIds.reduce((sum, tileIndex) => {
    const tileState = getTileState(state, tileIndex);
    if (tileState.hotel) return sum + hotelCost;
    return sum + (tileState.houses * houseCost);
  }, 0);
  player.money -= total;
  state.freeParkingPot += total;
  return total;
};

const markBankruptPlayers = (state) => {
  let changed = false;
  state.players.forEach((player) => {
    if (player.bankrupt || player.money >= 0) return;
    player.bankrupt = true;
    player.inJail = false;
    player.jailTurns = 0;
    player.propertyIds.forEach((tileIndex) => {
      setTileState(state, tileIndex, { ownerPlayerId: null, houses: 0, hotel: false });
    });
    player.propertyIds = [];
    appendLog(state, createLogEntry(`بازیکن ${player.playerId} ورشکست شد و از بازی خارج شد.`, 'danger', { playerId: player.playerId }));
    changed = true;
  });

  if (changed) maybeDeclareWinner(state);
};

const beginPostRollPhase = (state, extraTurn = false) => {
  if (state.winnerId) return;
  state.pending = null;
  state.phase = 'awaitEndTurn';
  state.extraTurnQueued = extraTurn;
};

const finalizeTurnAdvance = (state) => {
  state.pending = null;
  if (state.extraTurnQueued) {
    appendLog(state, createLogEntry(`بازیکن ${currentPlayer(state).playerId} دوباره نوبت دارد چون جفت آورد.`, 'success', { playerId: currentPlayer(state).playerId }));
    state.extraTurnQueued = false;
    state.phase = 'awaitRoll';
    return;
  }

  state.currentPlayerIndex = getNextActivePlayerIndex(state.players, state.currentPlayerIndex);
  state.turnNumber += 1;
  state.phase = 'awaitRoll';
  state.extraTurnQueued = false;

  const nextPlayer = currentPlayer(state);
  state.firstTurnPlayerIds = Array.isArray(state.firstTurnPlayerIds) ? state.firstTurnPlayerIds : [1];
  if (nextPlayer && !state.firstTurnPlayerIds.includes(nextPlayer.playerId)) {
    state.firstTurnPlayerIds.push(nextPlayer.playerId);
    appendLog(state, createLogEntry(`نوبت بازیکن ${nextPlayer.playerId} شروع شد.`, 'info', { playerId: nextPlayer.playerId, reason: 'شروع نوبت' }));
  }
};

const resolvePurchasableTile = (state, tileIndex, diceSum, extraTurn) => {
  const tile = boardData[tileIndex];
  const player = currentPlayer(state);
  const tileState = getTileState(state, tileIndex);

  if (!tileState.ownerPlayerId) {
    if (player.money >= tile.price) {
      state.pending = createBuyPending(tileIndex, player.playerId, tile.price);
      state.extraTurnQueued = extraTurn;
      state.phase = 'awaitEndTurn';
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} روی ${tile.name.replace(/\n/g, ' ')} فرود آمد و می‌تواند آن را بخرد.`, 'notice', { playerId: player.playerId, reason: 'فرصت خرید' }));
      return;
    }

    appendLog(state, createLogEntry(`بازیکن ${player.playerId} پول کافی برای خرید ${tile.name.replace(/\n/g, ' ')} ندارد.`, 'warning', { playerId: player.playerId, reason: 'خرید' }));
    beginPostRollPhase(state, extraTurn);
    return;
  }

  if (tileState.ownerPlayerId === player.playerId) {
    const ownerReward = getOwnerLandingReward(tile, tileState);
    if (ownerReward > 0) {
      player.money += ownerReward;
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} از سرمایه‌گذاری روی ${tile.name.replace(/\n/g, ' ')} مبلغ ${ownerReward}$ از بانک گرفت.`, 'success', { playerId: player.playerId, moneyDelta: ownerReward, moneyAmount: ownerReward, reason: 'درآمد مالک' }));
    } else {
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} روی ملک خودش ایستاد.`, 'neutral', { playerId: player.playerId }));
    }
    beginPostRollPhase(state, extraTurn);
    return;
  }

  const rent = getRentAmount(state, tileIndex, diceSum);
  transferMoney(state, player.playerId, tileState.ownerPlayerId, rent, 'اجاره');
  markBankruptPlayers(state);
  if (!state.winnerId) beginPostRollPhase(state, extraTurn);
};

const applyCardEffect = (state, pendingCard) => {
  const player = currentPlayer(state);
  const { card, tileIndex, diceSum, extraTurn } = pendingCard;
  const deckLabel = boardData[tileIndex].type === 'chance' ? 'کارت شانس' : 'صندوق اعلانات';
  const movementPath = [];

  appendLog(state, createLogEntry(card.text, 'notice', { playerId: player.playerId, reason: deckLabel }));

  switch (card.effect.type) {
    case 'money': {
      player.money += card.effect.amount;
      if (card.effect.amount < 0 && card.effect.addToParking) state.freeParkingPot += Math.abs(card.effect.amount);
      markBankruptPlayers(state);
      if (!state.winnerId) beginPostRollPhase(state, extraTurn);
      return { movementPath, movedPlayerId: player.playerId };
    }
    case 'goToJail': {
      sendPlayerToJail(state, player.playerId, `بازیکن ${player.playerId} با کارت مستقیم به زندان رفت.`);
      beginPostRollPhase(state, false);
      return { movementPath, movedPlayerId: player.playerId };
    }
    case 'repair': {
      const total = applyRepairs(state, player.playerId, card.effect.house, card.effect.hotel);
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} مبلغ ${total}$ برای تعمیرات پرداخت کرد.`, 'warning', { playerId: player.playerId, moneyDelta: -total, moneyAmount: total, reason: 'تعمیرات' }));
      markBankruptPlayers(state);
      if (!state.winnerId) beginPostRollPhase(state, extraTurn);
      return { movementPath, movedPlayerId: player.playerId };
    }
    case 'moveRelative': {
      const nextIndex = (player.position + card.effect.steps + boardLength) % boardLength;
      movementPath.push(...buildMovementPathBetween(player.position, nextIndex, { steps: card.effect.steps }));
      player.position = nextIndex;
      resolveTileAfterMove(state, nextIndex, diceSum, extraTurn, true);
      markBankruptPlayers(state);
      return { movementPath, movedPlayerId: player.playerId };
    }
    case 'moveTo': {
      const startPosition = player.position;
      const passedGo = card.effect.index < startPosition || card.effect.index === 0;
      movementPath.push(...buildMovementPathBetween(startPosition, card.effect.index, { allowPassGoReward: true }));
      player.position = card.effect.index;
      if (passedGo) {
        player.money += PASS_GO_AMOUNT;
        appendLog(state, createLogEntry(`بازیکن ${player.playerId} از شروع عبور کرد و ${PASS_GO_AMOUNT}$ گرفت.`, 'success', { playerId: player.playerId, moneyDelta: PASS_GO_AMOUNT, moneyAmount: PASS_GO_AMOUNT, reason: 'عبور از شروع' }));
      }
      resolveTileAfterMove(state, card.effect.index, diceSum, extraTurn, true);
      markBankruptPlayers(state);
      return { movementPath, movedPlayerId: player.playerId };
    }
    default:
      beginPostRollPhase(state, extraTurn);
      return { movementPath, movedPlayerId: player.playerId };
  }
};

export const resolvePendingCard = (state) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'card') {
    return { nextState, movementPath: [], movedPlayerId: currentPlayer(nextState).playerId };
  }

  const pendingCard = nextState.pending;
  nextState.pending = null;
  const result = applyCardEffect(nextState, pendingCard);
  return { nextState, movementPath: result.movementPath || [], movedPlayerId: result.movedPlayerId || pendingCard.playerId };
};

function resolveTileAfterMove(state, tileIndex, diceSum, extraTurn = false, fromCard = false) {
  const tile = boardData[tileIndex];
  const player = currentPlayer(state);

  switch (tile.type) {
    case 'property':
    case 'railroad':
    case 'utility':
      resolvePurchasableTile(state, tileIndex, diceSum, extraTurn);
      return;
    case 'tax':
      player.money -= tile.taxAmount;
      state.freeParkingPot += tile.taxAmount;
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} مبلغ ${tile.taxAmount}$ مالیات پرداخت کرد.`, 'payment', { playerId: player.playerId, moneyDelta: -tile.taxAmount, moneyAmount: tile.taxAmount, reason: 'مالیات' }));
      markBankruptPlayers(state);
      if (!state.winnerId) beginPostRollPhase(state, extraTurn);
      return;
    case 'bonus':
      player.money += tile.bonusAmount;
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} مبلغ ${tile.bonusAmount}$ پاداش گرفت.`, 'success', { playerId: player.playerId, moneyDelta: tile.bonusAmount, moneyAmount: tile.bonusAmount, reason: 'پاداش' }));
      beginPostRollPhase(state, extraTurn);
      return;
    case 'chance': {
      const card = chanceCards[Math.floor(Math.random() * chanceCards.length)];
      state.cardRevealSeq += 1;
      state.lastCard = { ...card, deckType: 'chance', playerId: player.playerId, revealSeq: state.cardRevealSeq };
      state.pending = { type: 'card', tileIndex, playerId: player.playerId, card: state.lastCard, deckType: 'chance', diceSum, extraTurn };
      state.phase = 'awaitEndTurn';
      state.extraTurnQueued = extraTurn;
      return;
    }
    case 'chest': {
      const card = chestCards[Math.floor(Math.random() * chestCards.length)];
      state.cardRevealSeq += 1;
      state.lastCard = { ...card, deckType: 'chest', playerId: player.playerId, revealSeq: state.cardRevealSeq };
      state.pending = { type: 'card', tileIndex, playerId: player.playerId, card: state.lastCard, deckType: 'chest', diceSum, extraTurn };
      state.phase = 'awaitEndTurn';
      state.extraTurnQueued = extraTurn;
      return;
    }
    case 'goToJail':
      sendPlayerToJail(state, player.playerId, `بازیکن ${player.playerId} به زندان فرستاده شد.`);
      beginPostRollPhase(state, false);
      return;
    case 'freeParking': {
      if (state.freeParkingPot > 0) {
        player.money += state.freeParkingPot;
        appendLog(state, createLogEntry(`بازیکن ${player.playerId} مبلغ ${state.freeParkingPot}$ از پارکینگ آزاد برداشت کرد.`, 'success', { playerId: player.playerId, moneyDelta: state.freeParkingPot, moneyAmount: state.freeParkingPot, reason: 'پارکینگ آزاد' }));
        state.freeParkingPot = 0;
      } else {
        appendLog(state, createLogEntry(`بازیکن ${player.playerId} روی پارکینگ آزاد فرود آمد.`, 'neutral', { playerId: player.playerId }));
      }
      beginPostRollPhase(state, extraTurn);
      return;
    }
    case 'go':
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} روی شروع ایستاد.`, 'notice', { playerId: player.playerId }));
      beginPostRollPhase(state, extraTurn);
      return;
    case 'jail':
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} برای بازدید وارد زندان شد.`, 'jail', { playerId: player.playerId }));
      beginPostRollPhase(state, extraTurn);
      return;
    default:
      if (!fromCard) beginPostRollPhase(state, extraTurn);
  }
}

export const createInitialGameState = ({ playerCount = 4, selectedTokenIds = [] } = {}) => {
  const safeCount = PLAYER_COUNTS.includes(playerCount) ? playerCount : 4;
  const used = new Set();
  const tokens = Array.from({ length: safeCount }, (_, index) => {
    const selected = ALL_TOKENS.find((token) => token.id === selectedTokenIds[index] && !used.has(token.id));
    const token = selected || ALL_TOKENS.find((item) => !used.has(item.id)) || ALL_TOKENS[index];
    used.add(token.id);
    return token;
  });

  const players = tokens.map((token, index) => createPlayer(token, index + 1));

  return {
    players,
    playerCount: safeCount,
    currentPlayerIndex: 0,
    ownership: {},
    pending: null,
    extraTurnQueued: false,
    phase: 'awaitRoll',
    freeParkingPot: 0,
    log: [createLogEntry('نوبت بازیکن ۱ شروع شد.', 'info', { playerId: 1, reason: 'شروع نوبت' })],
    dice: [1, 1],
    lastDiceTotal: 2,
    lastAction: 'نوبت بازیکن ۱ شروع شد.',
    lastCard: null,
    cardRevealSeq: 0,
    turnNumber: 1,
    firstTurnPlayerIds: [1],
    winnerId: null,
  };
};

export const updatePlayerToken = (state, playerId, tokenId) => {
  const nextState = cloneState(state);
  const player = nextState.players.find((entry) => entry.playerId === playerId);
  const token = ALL_TOKENS.find((entry) => entry.id === tokenId);
  if (!player || !token) return nextState;

  const alreadyTaken = nextState.players.some((entry) => entry.playerId !== playerId && entry.tokenId === tokenId);
  if (alreadyTaken) return nextState;

  player.tokenId = token.id;
  player.img = token.img;
  player.name = token.name;
  player.theme = getTokenTheme(token.id);
  appendLog(nextState, createLogEntry(`مهره‌ی بازیکن ${playerId} تغییر کرد.`, 'neutral', { playerId }));
  return nextState;
};

export const resetGame = (state, playerCount = state.playerCount) =>
  createInitialGameState({
    playerCount,
    selectedTokenIds: state.players.slice(0, playerCount).map((player) => player.tokenId),
  });

export const applyRoll = (state, diceValues) => {
  const nextState = cloneState(state);
  const [firstDie, secondDie] = diceValues;
  const diceSum = firstDie + secondDie;
  const player = currentPlayer(nextState);

  if (nextState.winnerId || nextState.pending || nextState.phase !== 'awaitRoll' || player.bankrupt) {
    return { nextState, movementPath: [], rolledPlayerId: player.playerId };
  }

  nextState.dice = [firstDie, secondDie];
  nextState.lastDiceTotal = diceSum;
  nextState.lastCard = null;

  const isDouble = firstDie === secondDie;
  nextState.extraTurnQueued = isDouble;
  const movementPath = [];

  if (player.inJail) {
    if (player.jailTurns >= JAIL_FREE_RELEASE_AFTER_FAILED_ROLLS) {
      releasePlayerFromJail(player);
      appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} بعد از سه تلاش ناموفق، رایگان از زندان آزاد شد.`, 'success', { playerId: player.playerId, reason: 'آزادی رایگان' }));
    } else if (isDouble) {
      releasePlayerFromJail(player);
      appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} با جفت آوردن از زندان آزاد شد.`, 'success', { playerId: player.playerId, reason: 'جفت تاس' }));
    } else {
      player.jailTurns += 1;
      const remainingAttempts = Math.max(0, JAIL_FREE_RELEASE_AFTER_FAILED_ROLLS - player.jailTurns);
      const hintText = remainingAttempts > 0
        ? ` ${remainingAttempts} تلاش دیگر تا آزادی رایگان باقی مانده است.`
        : ' نوبت بعد، بدون پرداخت آزاد می‌شود.';
      appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} برای خروج از زندان جفت نیاورد و این نوبت را از دست داد.${hintText}`, 'jail', { playerId: player.playerId, reason: 'زندان' }));
      beginPostRollPhase(nextState, false);
      return { nextState, movementPath: [], rolledPlayerId: player.playerId };
    }
  }

  const startPosition = player.position;
  for (let step = 1; step <= diceSum; step += 1) movementPath.push((startPosition + step) % boardLength);

  const targetPosition = movementPath.at(-1) ?? player.position;
  if (targetPosition < startPosition) {
    player.money += PASS_GO_AMOUNT;
    appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} از شروع عبور کرد و ${PASS_GO_AMOUNT}$ گرفت.`, 'success', { playerId: player.playerId, moneyDelta: PASS_GO_AMOUNT, moneyAmount: PASS_GO_AMOUNT, reason: 'عبور از شروع' }));
  }

  player.position = targetPosition;
  resolveTileAfterMove(nextState, targetPosition, diceSum, isDouble, false);
  markBankruptPlayers(nextState);
  return { nextState, movementPath, rolledPlayerId: player.playerId };
};

export const payJailBail = (state) => {
  const nextState = cloneState(state);
  const player = currentPlayer(nextState);

  if (nextState.winnerId || nextState.pending || nextState.phase !== 'awaitRoll' || player.bankrupt || !player.inJail || player.money < JAIL_BAIL_AMOUNT) {
    return nextState;
  }

  player.money -= JAIL_BAIL_AMOUNT;
  nextState.freeParkingPot += JAIL_BAIL_AMOUNT;
  releasePlayerFromJail(player);
  appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} برای آزادی از زندان ${JAIL_BAIL_AMOUNT}$ پرداخت کرد.`, 'payment', { playerId: player.playerId, moneyDelta: -JAIL_BAIL_AMOUNT, moneyAmount: JAIL_BAIL_AMOUNT, reason: 'آزادی از زندان' }));
  markBankruptPlayers(nextState);
  return nextState;
};

export const endTurn = (state) => {
  const nextState = cloneState(state);
  if (nextState.winnerId || nextState.pending || nextState.phase !== 'awaitEndTurn') return nextState;
  finalizeTurnAdvance(nextState);
  return nextState;
};

export const buyPendingProperty = (state) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'buy') return nextState;

  const player = currentPlayer(nextState);
  const tileIndex = nextState.pending.tileIndex;
  const tile = boardData[tileIndex];
  const tileState = getTileState(nextState, tileIndex);
  if (tileState.ownerPlayerId || player.money < tile.price) return nextState;

  player.money -= tile.price;
  player.propertyIds.push(tileIndex);
  setTileState(nextState, tileIndex, { ownerPlayerId: player.playerId, houses: 0, hotel: false });
  appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} ملک ${tile.name.replace(/\n/g, ' ')} را خرید.`, 'purchase', { playerId: player.playerId, moneyDelta: -tile.price, moneyAmount: tile.price, reason: 'خرید ملک' }));
  beginPostRollPhase(nextState, nextState.extraTurnQueued);
  return nextState;
};

export const skipPendingProperty = (state) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'buy') return nextState;
  appendLog(nextState, createLogEntry(`بازیکن ${currentPlayer(nextState).playerId} از خرید این ملک گذشت.`, 'neutral', { playerId: currentPlayer(nextState).playerId }));
  beginPostRollPhase(nextState, nextState.extraTurnQueued);
  return nextState;
};

export const startPendingPropertyAuction = (state) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'buy') return nextState;

  const tileIndex = nextState.pending.tileIndex;
  const tile = boardData[tileIndex];
  const tileState = getTileState(nextState, tileIndex);
  if (tileState.ownerPlayerId) return nextState;

  const openingBid = getAuctionOpeningBid(tile);
  const candidatePlayerIds = nextState.players
    .filter((player) => !player.bankrupt && player.money >= openingBid)
    .map((player) => player.playerId);

  if (!candidatePlayerIds.length) {
    appendLog(nextState, createLogEntry(`برای ${tile.name.replace(/\n/g, ' ')} هیچ خریداری در مزایده پیدا نشد.`, 'warning', { playerId: currentPlayer(nextState).playerId }));
    beginPostRollPhase(nextState, nextState.extraTurnQueued);
    return nextState;
  }

  const initiatorId = currentPlayer(nextState).playerId;
  nextState.pending = {
    type: 'auctionInvite',
    tileIndex,
    initiatedByPlayerId: initiatorId,
    openingBid,
    candidatePlayerIds,
    joinedPlayerIds: candidatePlayerIds.includes(initiatorId) ? [initiatorId] : [],
    declinedPlayerIds: [],
    durationMs: AUCTION_JOIN_DURATION_MS,
    endsAt: Date.now() + AUCTION_JOIN_DURATION_MS,
  };
  nextState.phase = 'awaitEndTurn';
  appendLog(nextState, createLogEntry(`دعوت مزایده برای ${tile.name.replace(/\n/g, ' ')} با قیمت شروع ${openingBid}$ ارسال شد.`, 'auction', { playerId: currentPlayer(nextState).playerId }));
  return nextState;
};

export const joinAuctionInvitation = (state, playerId) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'auctionInvite') return nextState;
  const pending = nextState.pending;
  if (!pending.candidatePlayerIds.includes(playerId)) return nextState;
  if ((pending.joinedPlayerIds || []).includes(playerId) || (pending.declinedPlayerIds || []).includes(playerId)) return nextState;

  pending.joinedPlayerIds = [...(pending.joinedPlayerIds || []), playerId];
  appendLog(nextState, createLogEntry(`بازیکن ${playerId} برای مزایده‌ی ${boardData[pending.tileIndex].name.replace(/\n/g, ' ')} اعلام آمادگی کرد.`, 'auction', { playerId }));
  return maybeResolveAuctionInvite(nextState);
};

export const declineAuctionInvitation = (state, playerId) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'auctionInvite') return nextState;
  const pending = nextState.pending;
  if (!pending.candidatePlayerIds.includes(playerId)) return nextState;
  if ((pending.joinedPlayerIds || []).includes(playerId) || (pending.declinedPlayerIds || []).includes(playerId)) return nextState;

  pending.declinedPlayerIds = [...(pending.declinedPlayerIds || []), playerId];
  appendLog(nextState, createLogEntry(`بازیکن ${playerId} در مزایده‌ی ${boardData[pending.tileIndex].name.replace(/\n/g, ' ')} شرکت نکرد.`, 'notice', { playerId }));
  return maybeResolveAuctionInvite(nextState);
};

export const resolveAuctionInvitation = (state) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'auctionInvite') return nextState;
  return createAuctionFromInvite(nextState);
};

export const submitAuctionBid = (state, playerId, amount) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'auction' || nextState.pending.auctionStatus === 'awarding') return nextState;

  const bidder = nextState.players.find((player) => player.playerId === playerId && !player.bankrupt);
  if (!bidder) return nextState;
  if (!nextState.pending.eligiblePlayerIds.includes(playerId)) return nextState;
  if ((nextState.pending.withdrawnPlayerIds || []).includes(playerId)) return nextState;
  if (nextState.pending.highestBidderId === playerId) return nextState;

  const minimumBid = nextState.pending.highestBidderId ? nextState.pending.currentBid + 1 : nextState.pending.openingBid;
  const safeAmount = Math.max(0, Number(amount) || 0);
  if (safeAmount < minimumBid || bidder.money < safeAmount) return nextState;

  nextState.pending.currentBid = safeAmount;
  nextState.pending.highestBidderId = playerId;
  nextState.pending.bidHistory = [...(nextState.pending.bidHistory || []), { playerId, amount: safeAmount, at: Date.now() }];
  nextState.pending.endsAt = Date.now() + (nextState.pending.durationMs || AUCTION_DURATION_MS);
  appendLog(nextState, createLogEntry(`بازیکن ${playerId} در مزایده‌ی ${boardData[nextState.pending.tileIndex].name.replace(/\n/g, ' ')} مبلغ ${safeAmount}$ پیشنهاد داد.`, 'auction', { playerId, moneyAmount: safeAmount, reason: 'مزایده' }));
  return nextState;
};

export const withdrawFromAuction = (state, playerId) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'auction' || nextState.pending.auctionStatus === 'awarding') return nextState;
  if (!nextState.pending.eligiblePlayerIds.includes(playerId)) return nextState;
  if ((nextState.pending.withdrawnPlayerIds || []).includes(playerId)) return nextState;
  if (nextState.pending.highestBidderId === playerId) return nextState;

  nextState.pending.withdrawnPlayerIds = [...(nextState.pending.withdrawnPlayerIds || []), playerId];
  const leader = getAuctionLeader(nextState.pending, nextState.players);
  nextState.pending.currentBid = leader.currentBid;
  nextState.pending.highestBidderId = leader.highestBidderId;
  appendLog(nextState, createLogEntry(`بازیکن ${playerId} از مزایده‌ی ${boardData[nextState.pending.tileIndex].name.replace(/\n/g, ' ')} عقب‌نشینی کرد.`, 'notice', { playerId }));

  const activeIds = getAuctionActivePlayerIds(nextState.pending, nextState.players);
  if (!leader.highestBidderId && activeIds.length === 0) {
    appendLog(nextState, createLogEntry(`مزایده‌ی ${boardData[nextState.pending.tileIndex].name.replace(/\n/g, ' ')} بدون پیشنهاد تمام شد.`, 'warning', { playerId: currentPlayer(nextState).playerId }));
    beginPostRollPhase(nextState, nextState.extraTurnQueued);
    return nextState;
  }
  if (leader.highestBidderId && activeIds.length === 1 && activeIds[0] === leader.highestBidderId) {
    announceAuctionAward(nextState);
  }
  return nextState;
};

export const finalizeAuction = (state) => {
  const nextState = cloneState(state);
  if (!nextState.pending || nextState.pending.type !== 'auction') return nextState;

  const tileIndex = nextState.pending.tileIndex;
  const tile = boardData[tileIndex];

  if (nextState.pending.auctionStatus !== 'awarding') {
    if (announceAuctionAward(nextState)) return nextState;
    appendLog(nextState, createLogEntry(`مزایده‌ی ${tile.name.replace(/\n/g, ' ')} بدون برنده تمام شد.`, 'warning', { playerId: currentPlayer(nextState).playerId }));
    beginPostRollPhase(nextState, nextState.extraTurnQueued);
    return nextState;
  }

  const winner = nextState.players.find((player) => player.playerId === nextState.pending.awardedWinnerId && !player.bankrupt);
  const amount = nextState.pending.awardedAmount || nextState.pending.currentBid;

  if (!winner || !amount || winner.money < amount) {
    appendLog(nextState, createLogEntry(`مزایده‌ی ${tile.name.replace(/\n/g, ' ')} بدون برنده تمام شد.`, 'warning', { playerId: currentPlayer(nextState).playerId }));
    beginPostRollPhase(nextState, nextState.extraTurnQueued);
    return nextState;
  }

  winner.money -= amount;
  if (!winner.propertyIds.includes(tileIndex)) winner.propertyIds.push(tileIndex);
  setTileState(nextState, tileIndex, { ownerPlayerId: winner.playerId, houses: 0, hotel: false });
  appendLog(nextState, createLogEntry(`ملک ${tile.name.replace(/\n/g, ' ')} در مزایده با مبلغ ${amount}$ به بازیکن ${winner.playerId} فروخته شد.`, 'purchase', { playerId: winner.playerId, moneyDelta: -amount, moneyAmount: amount, reason: 'مزایده' }));
  beginPostRollPhase(nextState, nextState.extraTurnQueued);
  return nextState;
};

export const canBuildOnTile = (state, tileIndex, playerId = currentPlayer(state).playerId) => {
  const tile = boardData[tileIndex];
  if (!tile || tile.type !== 'property') return false;
  const tileState = getTileState(state, tileIndex);
  if (tileState.ownerPlayerId !== playerId || tileState.hotel) return false;
  if (!ownsFullGroup(state, playerId, tile.group)) return false;
  const player = state.players.find((entry) => entry.playerId === playerId);
  return Boolean(player && player.money >= tile.houseCost);
};

export const buildOnTile = (state, tileIndex) => {
  const nextState = cloneState(state);
  if (!canBuildOnTile(nextState, tileIndex)) return nextState;

  const tile = boardData[tileIndex];
  const player = currentPlayer(nextState);
  const tileState = getTileState(nextState, tileIndex);
  player.money -= tile.houseCost;

  if (tileState.houses >= 3) {
    tileState.houses = 0;
    tileState.hotel = true;
    appendLog(nextState, createLogEntry(`روی ${tile.name.replace(/\n/g, ' ')} هتل ساخته شد.`, 'purchase', { playerId: player.playerId, moneyDelta: -tile.houseCost, moneyAmount: tile.houseCost, reason: 'ساخت هتل' }));
  } else {
    tileState.houses += 1;
    appendLog(nextState, createLogEntry(`روی ${tile.name.replace(/\n/g, ' ')} یک خانه ساخته شد.`, 'purchase', { playerId: player.playerId, moneyDelta: -tile.houseCost, moneyAmount: tile.houseCost, reason: 'ساخت خانه' }));
  }

  setTileState(nextState, tileIndex, tileState);
  return nextState;
};

export const canStartTrade = (state) => Boolean(!state.winnerId && !state.pending && state.phase === 'awaitEndTurn');

export const executeTrade = (state, trade) => {
  const nextState = cloneState(state);
  if (!canStartTrade(nextState)) return nextState;

  const active = currentPlayer(nextState);
  const target = nextState.players.find((player) => player.playerId === trade.targetPlayerId && !player.bankrupt);
  if (!target || target.playerId === active.playerId) return nextState;

  const offerCash = Math.max(0, Number(trade.offerCash) || 0);
  const requestCash = Math.max(0, Number(trade.requestCash) || 0);
  const offerPropertyIds = Array.from(new Set((trade.offerPropertyIds || []).map(Number))).filter((tileIndex) => active.propertyIds.includes(tileIndex));
  const requestPropertyIds = Array.from(new Set((trade.requestPropertyIds || []).map(Number))).filter((tileIndex) => target.propertyIds.includes(tileIndex));
  if (!offerCash && !requestCash && !offerPropertyIds.length && !requestPropertyIds.length) return nextState;
  if (active.money < offerCash || target.money < requestCash) return nextState;

  active.money -= offerCash;
  target.money += offerCash;
  target.money -= requestCash;
  active.money += requestCash;

  offerPropertyIds.forEach((tileIndex) => {
    active.propertyIds = active.propertyIds.filter((id) => id !== tileIndex);
    if (!target.propertyIds.includes(tileIndex)) target.propertyIds.push(tileIndex);
    setTileState(nextState, tileIndex, { ownerPlayerId: target.playerId });
  });

  requestPropertyIds.forEach((tileIndex) => {
    target.propertyIds = target.propertyIds.filter((id) => id !== tileIndex);
    if (!active.propertyIds.includes(tileIndex)) active.propertyIds.push(tileIndex);
    setTileState(nextState, tileIndex, { ownerPlayerId: active.playerId });
  });

  const detailParts = [];
  if (offerCash) {
    detailParts.push(`${offerCash}$ داد`);
    appendLog(nextState, createPlayerPaymentLog(active.playerId, target.playerId, offerCash, 'معامله'));
  }
  if (requestCash) {
    detailParts.push(`${requestCash}$ گرفت`);
    appendLog(nextState, createPlayerPaymentLog(target.playerId, active.playerId, requestCash, 'معامله'));
  }
  if (offerPropertyIds.length) detailParts.push(`${offerPropertyIds.length} ملک داد`);
  if (requestPropertyIds.length) detailParts.push(`${requestPropertyIds.length} ملک گرفت`);

  appendLog(
    nextState,
    createLogEntry(`بازیکن ${active.playerId} با بازیکن ${target.playerId} معامله را نهایی کرد${detailParts.length ? ` و ${detailParts.join(' • ')}` : ''}.`, 'trade', {
      playerId: active.playerId,
      targetPlayerId: target.playerId,
      moneyDelta: requestCash - offerCash,
    }),
  );

  return nextState;
};

export const getPlayerAssets = (state, playerId) =>
  state.players
    .find((player) => player.playerId === playerId)
    ?.propertyIds.map((tileIndex) => {
      const tile = boardData[tileIndex];
      const tileState = getTileState(state, tileIndex);
      return {
        ...tile,
        tileIndex,
        houses: tileState.houses,
        hotel: tileState.hotel,
        canBuild: canBuildOnTile(state, tileIndex, playerId),
        currentRent: getRentAmount(state, tileIndex, state.lastDiceTotal),
      };
    }) || [];

export const hydrateSavedState = (savedState) => {
  if (!savedState || typeof savedState !== 'object') return null;
  if (!Array.isArray(savedState.players) || typeof savedState.playerCount !== 'number') return null;

  let normalizedPending = savedState.pending || null;
  if (normalizedPending?.type === 'buy') {
    const tile = boardData[normalizedPending.tileIndex];
    normalizedPending = {
      ...normalizedPending,
      price: normalizedPending.price ?? tile?.price ?? 0,
      durationMs: normalizedPending.durationMs || BUY_PROMPT_DURATION_MS,
      endsAt: normalizedPending.endsAt || (Date.now() + (normalizedPending.durationMs || BUY_PROMPT_DURATION_MS)),
      auctionDisabled: Boolean(normalizedPending.auctionDisabled),
    };
  }
  if (normalizedPending?.type === 'auctionInvite') {
    const tile = boardData[normalizedPending.tileIndex];
    normalizedPending = {
      ...normalizedPending,
      openingBid: normalizedPending.openingBid || getAuctionOpeningBid(tile),
      durationMs: normalizedPending.durationMs || AUCTION_JOIN_DURATION_MS,
      endsAt: normalizedPending.endsAt || (Date.now() + (normalizedPending.durationMs || AUCTION_JOIN_DURATION_MS)),
      candidatePlayerIds: Array.isArray(normalizedPending.candidatePlayerIds) ? normalizedPending.candidatePlayerIds : [],
      joinedPlayerIds: Array.isArray(normalizedPending.joinedPlayerIds) ? normalizedPending.joinedPlayerIds : [],
      declinedPlayerIds: Array.isArray(normalizedPending.declinedPlayerIds) ? normalizedPending.declinedPlayerIds : [],
    };
  }
  if (normalizedPending?.type === 'auction') {
    const leader = getAuctionLeader(normalizedPending, savedState.players || []);
    const tile = boardData[normalizedPending.tileIndex];
    normalizedPending = {
      ...normalizedPending,
      currentBid: leader.currentBid,
      highestBidderId: leader.highestBidderId,
      openingBid: normalizedPending.openingBid || getAuctionOpeningBid(tile),
      durationMs: normalizedPending.durationMs || AUCTION_DURATION_MS,
      endsAt: normalizedPending.endsAt || (Date.now() + (normalizedPending.durationMs || AUCTION_DURATION_MS)),
      bidHistory: Array.isArray(normalizedPending.bidHistory) ? normalizedPending.bidHistory : [],
      withdrawnPlayerIds: Array.isArray(normalizedPending.withdrawnPlayerIds) ? normalizedPending.withdrawnPlayerIds : [],
      eligiblePlayerIds: Array.isArray(normalizedPending.eligiblePlayerIds) ? normalizedPending.eligiblePlayerIds : [],
    };
  }
  return {
    ...savedState,
    phase: savedState.phase || 'awaitRoll',
    extraTurnQueued: Boolean(savedState.extraTurnQueued),
    log: Array.isArray(savedState.log) ? savedState.log.map((entry) => ({
      ...entry,
      at: entry.at || Date.now(),
      playerId: typeof entry.playerId === 'number' ? entry.playerId : inferPlayerId(entry.text || ''),
      targetPlayerId: typeof entry.targetPlayerId === 'number' ? entry.targetPlayerId : null,
      moneyDelta: typeof entry.moneyDelta === 'number' ? entry.moneyDelta : null,
      moneyAmount: typeof entry.moneyAmount === 'number' ? entry.moneyAmount : (typeof entry.moneyDelta === 'number' ? Math.abs(entry.moneyDelta) : null),
      reason: entry.reason || getDefaultLogReason(entry.tone),
    })) : [],
    pending: normalizedPending,
    firstTurnPlayerIds: Array.isArray(savedState.firstTurnPlayerIds) ? savedState.firstTurnPlayerIds : [1],
    players: savedState.players.map((player) => ({
      ...player,
      theme: getTokenTheme(player.tokenId),
    })),
  };
};
