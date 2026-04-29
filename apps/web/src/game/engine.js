import { ALL_TOKENS, PLAYER_COUNTS, STARTING_MONEY, PASS_GO_AMOUNT, JAIL_POSITION, getTokenTheme } from './tokens.js';
import { boardData, boardLength, PURCHASEABLE_TYPES, getGroupTileIndexes } from './board.js';
import { chanceCards, chestCards } from './cards.js';

const MAX_LOG = 16;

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

const createLogEntry = (text, tone = 'neutral', meta = {}) => ({
  id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  text,
  tone,
  playerId: meta.playerId ?? inferPlayerId(text),
  moneyDelta: typeof meta.moneyDelta === 'number' ? meta.moneyDelta : null,
});

const appendLog = (state, entry) => {
  state.log = [entry, ...state.log].slice(0, MAX_LOG);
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

const getTileState = (state, tileIndex) => state.ownership[tileIndex] || { ownerPlayerId: null, houses: 0, hotel: false };

const setTileState = (state, tileIndex, next) => {
  state.ownership[tileIndex] = { ...getTileState(state, tileIndex), ...next };
};

const ownsFullGroup = (state, playerId, group) => {
  const indexes = getGroupTileIndexes(group);
  return indexes.length > 0 && indexes.every((index) => getTileState(state, index).ownerPlayerId === playerId);
};

const getBuildLevel = (tileState) => (tileState.hotel ? 5 : tileState.houses);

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

const transferMoney = (state, fromPlayerId, toPlayerId, amount, logText) => {
  const from = state.players.find((player) => player.playerId === fromPlayerId);
  const to = state.players.find((player) => player.playerId === toPlayerId);
  if (!from || !to || amount <= 0) return;
  from.money -= amount;
  to.money += amount;
  appendLog(state, createLogEntry(logText, 'warning', { playerId: fromPlayerId, moneyDelta: -amount }));
};

const sendPlayerToJail = (state, playerId, reasonText) => {
  const player = state.players.find((entry) => entry.playerId === playerId);
  if (!player) return;
  player.position = JAIL_POSITION;
  player.inJail = true;
  player.jailTurns = 0;
  appendLog(state, createLogEntry(reasonText, 'warning', { playerId }));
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
};

const resolvePurchasableTile = (state, tileIndex, diceSum, extraTurn) => {
  const tile = boardData[tileIndex];
  const player = currentPlayer(state);
  const tileState = getTileState(state, tileIndex);

  if (!tileState.ownerPlayerId) {
    if (player.money >= tile.price) {
      state.pending = { type: 'buy', tileIndex, playerId: player.playerId, price: tile.price };
      state.extraTurnQueued = extraTurn;
      state.phase = 'awaitEndTurn';
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} روی ${tile.name.replace(/\n/g, ' ')} فرود آمد و می‌تواند آن را بخرد.`, 'info', { playerId: player.playerId }));
      return;
    }

    appendLog(state, createLogEntry(`بازیکن ${player.playerId} پول کافی برای خرید ${tile.name.replace(/\n/g, ' ')} ندارد.`, 'warning', { playerId: player.playerId }));
    beginPostRollPhase(state, extraTurn);
    return;
  }

  if (tileState.ownerPlayerId === player.playerId) {
    appendLog(state, createLogEntry(`بازیکن ${player.playerId} روی ملک خودش ایستاد.`, 'neutral', { playerId: player.playerId }));
    beginPostRollPhase(state, extraTurn);
    return;
  }

  const rent = getRentAmount(state, tileIndex, diceSum);
  transferMoney(state, player.playerId, tileState.ownerPlayerId, rent, `بازیکن ${player.playerId} مبلغ ${rent}$ اجاره پرداخت کرد.`);
  markBankruptPlayers(state);
  if (!state.winnerId) beginPostRollPhase(state, extraTurn);
};

const applyCardEffect = (state, card, tileIndex, diceSum, extraTurn) => {
  const player = currentPlayer(state);
  appendLog(state, createLogEntry(`کارت ${boardData[tileIndex].type === 'chance' ? 'شانس' : 'صندوق'}: ${card.text}`, 'info', { playerId: player.playerId }));

  switch (card.effect.type) {
    case 'money': {
      player.money += card.effect.amount;
      if (card.effect.amount < 0 && card.effect.addToParking) state.freeParkingPot += Math.abs(card.effect.amount);
      markBankruptPlayers(state);
      if (!state.winnerId) beginPostRollPhase(state, extraTurn);
      return;
    }
    case 'goToJail': {
      sendPlayerToJail(state, player.playerId, `بازیکن ${player.playerId} با کارت مستقیم به زندان رفت.`);
      beginPostRollPhase(state, false);
      return;
    }
    case 'repair': {
      const total = applyRepairs(state, player.playerId, card.effect.house, card.effect.hotel);
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} مبلغ ${total}$ برای تعمیرات پرداخت کرد.`, 'warning', { playerId: player.playerId, moneyDelta: -total }));
      markBankruptPlayers(state);
      if (!state.winnerId) beginPostRollPhase(state, extraTurn);
      return;
    }
    case 'moveRelative': {
      const nextIndex = (player.position + card.effect.steps + boardLength) % boardLength;
      player.position = nextIndex;
      resolveTileAfterMove(state, nextIndex, diceSum, extraTurn, true);
      return;
    }
    case 'moveTo': {
      const passedGo = card.effect.index < player.position;
      player.position = card.effect.index;
      if (passedGo || card.effect.index === 0) {
        player.money += PASS_GO_AMOUNT;
        appendLog(state, createLogEntry(`بازیکن ${player.playerId} از شروع عبور کرد و ${PASS_GO_AMOUNT}$ گرفت.`, 'success', { playerId: player.playerId, moneyDelta: PASS_GO_AMOUNT }));
      }
      resolveTileAfterMove(state, card.effect.index, diceSum, extraTurn, true);
      return;
    }
    default:
      beginPostRollPhase(state, extraTurn);
  }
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
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} مبلغ ${tile.taxAmount}$ مالیات پرداخت کرد.`, 'warning', { playerId: player.playerId, moneyDelta: -tile.taxAmount }));
      markBankruptPlayers(state);
      if (!state.winnerId) beginPostRollPhase(state, extraTurn);
      return;
    case 'bonus':
      player.money += tile.bonusAmount;
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} مبلغ ${tile.bonusAmount}$ پاداش گرفت.`, 'success', { playerId: player.playerId, moneyDelta: tile.bonusAmount }));
      beginPostRollPhase(state, extraTurn);
      return;
    case 'chance': {
      const card = chanceCards[Math.floor(Math.random() * chanceCards.length)];
      state.cardRevealSeq += 1;
      state.lastCard = { ...card, deckType: 'chance', playerId: player.playerId, revealSeq: state.cardRevealSeq };
      applyCardEffect(state, state.lastCard, tileIndex, diceSum, extraTurn);
      return;
    }
    case 'chest': {
      const card = chestCards[Math.floor(Math.random() * chestCards.length)];
      state.cardRevealSeq += 1;
      state.lastCard = { ...card, deckType: 'chest', playerId: player.playerId, revealSeq: state.cardRevealSeq };
      applyCardEffect(state, state.lastCard, tileIndex, diceSum, extraTurn);
      return;
    }
    case 'goToJail':
      sendPlayerToJail(state, player.playerId, `بازیکن ${player.playerId} به زندان فرستاده شد.`);
      beginPostRollPhase(state, false);
      return;
    case 'freeParking': {
      if (state.freeParkingPot > 0) {
        player.money += state.freeParkingPot;
        appendLog(state, createLogEntry(`بازیکن ${player.playerId} مبلغ ${state.freeParkingPot}$ از پارکینگ آزاد برداشت کرد.`, 'success', { playerId: player.playerId, moneyDelta: state.freeParkingPot }));
        state.freeParkingPot = 0;
      } else {
        appendLog(state, createLogEntry(`بازیکن ${player.playerId} روی پارکینگ آزاد فرود آمد.`, 'neutral', { playerId: player.playerId }));
      }
      beginPostRollPhase(state, extraTurn);
      return;
    }
    case 'go':
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} روی شروع ایستاد.`, 'success', { playerId: player.playerId }));
      beginPostRollPhase(state, extraTurn);
      return;
    case 'jail':
      appendLog(state, createLogEntry(`بازیکن ${player.playerId} برای بازدید وارد زندان شد.`, 'neutral', { playerId: player.playerId }));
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
    log: [createLogEntry('نوبت بازیکن ۱ شروع شد.', 'info', { playerId: 1 })],
    dice: [1, 1],
    lastDiceTotal: 2,
    lastAction: 'نوبت بازیکن ۱ شروع شد.',
    lastCard: null,
    cardRevealSeq: 0,
    turnNumber: 1,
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
    if (isDouble) {
      player.inJail = false;
      player.jailTurns = 0;
      appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} با جفت آوردن از زندان آزاد شد.`, 'success', { playerId: player.playerId }));
    } else if (player.jailTurns >= 1) {
      player.inJail = false;
      player.jailTurns = 0;
      player.money -= 50;
      nextState.freeParkingPot += 50;
      appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} برای خروج از زندان ۵۰$ پرداخت کرد.`, 'warning', { playerId: player.playerId, moneyDelta: -50 }));
    } else {
      player.jailTurns = 1;
      appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} این نوبت را در زندان از دست داد.`, 'warning', { playerId: player.playerId }));
      beginPostRollPhase(nextState, false);
      return { nextState, movementPath: [], rolledPlayerId: player.playerId };
    }
  }

  const startPosition = player.position;
  for (let step = 1; step <= diceSum; step += 1) movementPath.push((startPosition + step) % boardLength);

  const targetPosition = movementPath.at(-1) ?? player.position;
  if (targetPosition < startPosition) {
    player.money += PASS_GO_AMOUNT;
    appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} از شروع عبور کرد و ${PASS_GO_AMOUNT}$ گرفت.`, 'success', { playerId: player.playerId, moneyDelta: PASS_GO_AMOUNT }));
  }

  player.position = targetPosition;
  resolveTileAfterMove(nextState, targetPosition, diceSum, isDouble, false);
  markBankruptPlayers(nextState);
  return { nextState, movementPath, rolledPlayerId: player.playerId };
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
  appendLog(nextState, createLogEntry(`بازیکن ${player.playerId} ملک ${tile.name.replace(/\n/g, ' ')} را خرید.`, 'success', { playerId: player.playerId, moneyDelta: -tile.price }));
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

  if (tileState.houses >= 4) {
    tileState.houses = 0;
    tileState.hotel = true;
    appendLog(nextState, createLogEntry(`روی ${tile.name.replace(/\n/g, ' ')} هتل ساخته شد.`, 'success', { playerId: player.playerId, moneyDelta: -tile.houseCost }));
  } else {
    tileState.houses += 1;
    appendLog(nextState, createLogEntry(`روی ${tile.name.replace(/\n/g, ' ')} یک خانه ساخته شد.`, 'success', { playerId: player.playerId, moneyDelta: -tile.houseCost }));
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
  if (offerCash) detailParts.push(`${offerCash}$ پرداخت کرد`);
  if (requestCash) detailParts.push(`${requestCash}$ گرفت`);
  if (offerPropertyIds.length) detailParts.push(`${offerPropertyIds.length} ملک داد`);
  if (requestPropertyIds.length) detailParts.push(`${requestPropertyIds.length} ملک گرفت`);

  appendLog(
    nextState,
    createLogEntry(`بازیکن ${active.playerId} با بازیکن ${target.playerId} معامله کرد${detailParts.length ? ` و ${detailParts.join(' • ')}` : ''}.`, 'info', {
      playerId: active.playerId,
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
  return {
    ...savedState,
    phase: savedState.phase || 'awaitRoll',
    extraTurnQueued: Boolean(savedState.extraTurnQueued),
    log: Array.isArray(savedState.log) ? savedState.log.map((entry) => ({
      ...entry,
      playerId: typeof entry.playerId === 'number' ? entry.playerId : inferPlayerId(entry.text || ''),
      moneyDelta: typeof entry.moneyDelta === 'number' ? entry.moneyDelta : null,
    })) : [],
    players: savedState.players.map((player) => ({
      ...player,
      theme: getTokenTheme(player.tokenId),
    })),
  };
};
