export const GAME_TIMERS_MS = Object.freeze({
  rollDice: 30000,
  buyPrompt: 20000,
  auctionInvite: 15000,
  auctionBid: 25000,
  endTurn: 30000,
  tradeResponse: 30000,
  tradeReview: 60000,
  auctionAwardDisplay: 3000,
  cardRevealAutoClose: 5000,
});

export const PAUSE_RULES = Object.freeze({
  voteThresholdPercent: 75,
  requestsPerPlayer: 2,
  rejectedRequestCooldownMs: 5 * 60 * 1000,
});
