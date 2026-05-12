import { FaMoneyBillWave } from 'react-icons/fa6';
import BoardTile from '../BoardTile.jsx';
import Dice3D from '../Dice3D.jsx';
import PendingPrompt from '../modals/PendingPrompt.jsx';
import { boardData } from '../constants.jsx';
import { JAIL_BAIL_AMOUNT } from '../../config/gameUi.js';
import { formatBurstAmount, getLogToneStyle } from '../../utils/gameUi.js';
import CenterDeck from './CenterDeck.jsx';
import TimerStatusBox from '../ui/TimerStatusBox.jsx';

const turnTimerLabels = {
  rollDice: 'پرتاب تاس',
  endTurn: 'پایان نوبت',
};

function TurnActionTimerBox({ turnTimer, compact = false }) {
  if (!turnTimer) return null;
  const isUrgent = turnTimer.secondsLeft <= 5;
  const label = turnTimerLabels[turnTimer.type] || 'اکشن نوبت';
  const helpText = turnTimer.type === 'rollDice'
    ? 'اگر تاس نریزی، سیستم خودکار تاس می‌اندازد'
    : 'اگر نوبت را تمام نکنی، سیستم خودکار رد می‌کند';

  return (
    <TimerStatusBox
      label={label}
      secondsLeft={turnTimer.secondsLeft}
      progress={turnTimer.progress}
      helperText={helpText}
      isUrgent={isUrgent}
      compact={compact}
      className="w-full"
    />
  );
}

export default function GameBoard({
  boardRef,
  chanceDeckRef,
  chestDeckRef,
  boardSize,
  viewport,
  moneyBursts,
  statusBursts,
  getBurstStyle,
  diceValues,
  isDiceRolling,
  isRollLocked,
  handlePrimaryAction,
  handlePayJailBail,
  actionDisabled,
  primaryButtonLabel,
  gameState,
  pendingTile,
  activePlayer,
  boardRect,
  auctionNow,
  onBuyPending,
  onSkipPending,
  onStartAuction,
  displayPositions,
  steppedOnTile,
  handleTileOpen,
  jailAttemptsRemaining,
  turnTimer,
}) {
  const isCompactBoard = boardSize < 690 || viewport.height < 800;
  const isDenseBoard = boardSize < 625 || viewport.height < 735;
  const isTightCenter = isDenseBoard || boardSize < 700 || viewport.height <= 790;
  const deckOffsetClass = isDenseBoard ? 'top-[4%]' : isCompactBoard ? 'top-[5.25%]' : 'top-[8%]';
  const centerControlWidthClass = isDenseBoard ? 'w-[min(64%,306px)]' : isCompactBoard ? 'w-[min(62%,324px)]' : 'w-[min(56%,340px)]';
  const centerControlBottomClass = isDenseBoard ? 'bottom-[2.5%]' : isCompactBoard ? 'bottom-[3.25%]' : 'bottom-[7%]';
  const diceSize = isDenseBoard ? 50 : isCompactBoard ? 56 : 66;
  const jailHelpText = jailAttemptsRemaining > 0
    ? isTightCenter
      ? `${jailAttemptsRemaining} تلاش تا آزادی رایگان باقی مانده`
      : `${jailAttemptsRemaining} تلاش تا آزادی رایگان باقی مانده است`
    : isTightCenter
      ? 'نوبت بعد رایگان آزاد می‌شوی'
      : 'اگر این نوبت هم جفت نیاوری، نوبت بعد رایگان آزاد می‌شوی.';

  return (
    <main className="relative z-10 flex h-full items-center justify-center px-2 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-[calc(env(safe-area-inset-top)+82px)] md:px-4 md:pt-[calc(env(safe-area-inset-top)+88px)]">
      <div className="relative flex items-center justify-center">
        <div
          ref={boardRef}
          className={`relative grid bg-[#c79f74] p-[4px] shadow-[0_30px_80px_rgba(95,67,43,0.28)] ${isCompactBoard ? 'rounded-[24px] md:rounded-[28px]' : 'rounded-[30px] md:rounded-[36px] md:p-2'}`}
          style={{
            width: boardSize,
            height: boardSize,
            gridTemplateColumns: 'repeat(11, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(11, minmax(0, 1fr))',
            gap: isDenseBoard ? 2 : viewport.width < 640 ? 2 : 4,
            backgroundImage: 'linear-gradient(180deg,#dfc29b 0%,#c89d71 28%,#d9bb94 54%,#b9875a 100%), repeating-linear-gradient(90deg, rgba(255,255,255,0.12) 0 10px, rgba(121,82,49,0.08) 10px 20px)',
          }}
        >
          <div
            className={`col-start-2 col-end-11 row-start-2 row-end-11 relative overflow-hidden border border-[#7d5b3f]/35 bg-[radial-gradient(ellipse_at_center,#91ad83_0%,#6f8767_60%,#586c55_100%)] shadow-inner ${isCompactBoard ? 'rounded-[18px] md:rounded-[22px]' : 'rounded-[22px] md:rounded-[28px]'}`}
            style={{ containerType: 'size' }}
          >
            <div className={`absolute left-[6%] ${deckOffsetClass} z-10`}><CenterDeck ref={chanceDeckRef} type="chance" compact={isCompactBoard} /></div>
            <div className={`absolute right-[6%] ${deckOffsetClass} z-10`}><CenterDeck ref={chestDeckRef} type="chest" compact={isCompactBoard} /></div>

            {moneyBursts.map((burst) => (
              <div key={burst.id} className={`pointer-events-none absolute z-30 text-sm font-black md:text-base ${burst.amount > 0 ? 'text-emerald-800' : 'text-rose-800'} animate-money-burst`} style={getBurstStyle(burst)}>
                {formatBurstAmount(burst.amount)}
              </div>
            ))}

            <div className={`pointer-events-none absolute left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2 ${isCompactBoard ? 'top-[9%]' : 'top-[12%]'}`}>
              {statusBursts.map((burst) => {
                const surface = getLogToneStyle(burst.tone);
                return (
                  <div key={burst.id} className="animate-status-burst rounded-full border px-4 py-2 text-xs font-black shadow-[0_14px_34px_rgba(2,6,23,0.34)] md:text-sm" style={{ background: surface.background, borderColor: surface.borderColor, color: surface.color }}>
                    {burst.label}
                  </div>
                );
              })}
            </div>

            <div className={`absolute left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2 ${centerControlWidthClass} ${centerControlBottomClass}`}>
              <TurnActionTimerBox turnTimer={turnTimer} compact={isCompactBoard} />
              <div className={`flex w-full flex-col items-center rounded-[28px] border border-[#cfae8b] bg-[linear-gradient(180deg,#fbf4ea_0%,#edd8bc_100%)] shadow-[0_20px_50px_rgba(95,67,43,0.18)] backdrop-blur-xl ${isTightCenter ? 'px-3 py-2.5' : isCompactBoard ? 'px-3 py-3' : 'px-4 py-4 md:px-5'}`}>
                {activePlayer.inJail && gameState.phase === 'awaitRoll' && !isRollLocked ? (
                  <div className={`w-full rounded-[22px] border border-[#b8cda5] bg-[linear-gradient(180deg,#eef6e5_0%,#dcebcf_100%)] text-[#4e693b] ${isTightCenter ? 'mb-1.5 p-1.5' : 'mb-3 p-3'}`}>
                    <div className={`relative overflow-hidden rounded-[18px] border border-[#a9c295] bg-white/38 ${isTightCenter ? 'px-2.5 py-2' : 'px-3 py-3'}`}>
                      {!isTightCenter ? <div className="pointer-events-none absolute -left-1 top-1/2 -translate-y-1/2 text-[58px] text-[#6e8f63]/[0.07]"><FaMoneyBillWave /></div> : null}
                      <div className={`relative ${isTightCenter ? 'flex flex-col gap-1.5' : ''}`}>
                        <div className={`${isTightCenter ? 'text-[10px]' : 'text-xs'} font-black text-center`}>برای آزادی 50$ پرداخت کن یا جفت بیار. {jailHelpText}</div>
                        {/* <div className={`${isTightCenter ? 'text-[9px] leading-3' : 'mt-1 text-[10.5px] leading-5'} font-bold text-[#6d845c]`}>یا جفت بیار </div> */}
                        <button
                          type="button"
                          onClick={handlePayJailBail}
                          disabled={activePlayer.money < JAIL_BAIL_AMOUNT || actionDisabled}
                          className={`${isTightCenter ? 'mt-0.5 px-2.5 py-1.5 text-[10px]  w-full' : 'mt-2 px-3 py-2 text-[11px] mx-auto w-full'} inline-flex items-center justify-center gap-2 rounded-2xl border font-black transition ${activePlayer.money < JAIL_BAIL_AMOUNT || actionDisabled ? 'cursor-not-allowed border-[#cad8bc] bg-white/35 text-[#92a483]' : 'border-[#9eb88a] bg-[linear-gradient(180deg,#fdfef9_0%,#eef5e4_100%)] text-[#466236] active:scale-[0.98]'}`}
                        >
                          <FaMoneyBillWave className="opacity-75" />
                          پرداخت 50$ و آزادی
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
                <div className={`flex items-center ${isTightCenter ? 'my-2 gap-7' : 'my-3 gap-6 md:gap-12'}`}>
                  <Dice3D value={diceValues[0]} rolling={isDiceRolling} size={diceSize} />
                  <Dice3D value={diceValues[1]} rolling={isDiceRolling} size={diceSize} />
                </div>
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  disabled={actionDisabled || Boolean(gameState.pending)}
                  className={`${isTightCenter ? 'mt-2 px-3 py-2 text-xs' : 'mt-4 px-4 py-3 text-sm md:text-base'} w-full rounded-2xl border-2 border-[#b9cda8] font-black shadow-lg transition ${actionDisabled || gameState.pending ? 'cursor-not-allowed bg-[#ece1d2] text-[#9a856f]' : 'bg-[linear-gradient(180deg,#d4e7c8_0%,#aacd9f_100%)] text-[#365235] active:scale-[0.985]'}`}
                >
                  {primaryButtonLabel}
                </button>
              </div>
            </div>

            {gameState.pending?.type === 'buy' ? (
              <PendingPrompt
                pendingTile={pendingTile}
                pendingBuy={gameState.pending}
                currentPlayer={activePlayer}
                nowMs={auctionNow}
                onBuy={onBuyPending}
                onSkip={onSkipPending}
                onAuction={onStartAuction}
                boardRect={boardRect}
              />
            ) : null}
          </div>

          {boardData.map((tile, index) => {
            const tilePlayers = gameState.players.filter((player, playerIndex) => !player.bankrupt && displayPositions[playerIndex] === index);
            const tileState = gameState.ownership[index] || { ownerPlayerId: null, houses: 0, hotel: false };
            const ownerPlayer = gameState.players.find((player) => player.playerId === tileState.ownerPlayerId);
            return <BoardTile key={index} tile={tile} index={index} playersOnTile={tilePlayers} ownerPlayer={ownerPlayer} houses={tileState.houses} hotel={tileState.hotel} isStepped={steppedOnTile === index} onClick={handleTileOpen} boardSize={boardSize} />;
          })}
        </div>
      </div>
    </main>
  );
}
