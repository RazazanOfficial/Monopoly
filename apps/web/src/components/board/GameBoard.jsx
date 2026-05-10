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

function TurnActionTimerBox({ turnTimer }) {
  if (!turnTimer) return null;
  const isUrgent = turnTimer.secondsLeft <= 5;
  const label = turnTimerLabels[turnTimer.type] || 'اکشن نوبت';
  const helpText = turnTimer.type === 'rollDice'
    ? 'اگر تاس نزنی، سیستم خودکار تاس می‌اندازد.'
    : 'اگر نوبت را تمام نکنی، سیستم خودکار رد می‌کند.';

  return (
    <TimerStatusBox
      label={label}
      secondsLeft={turnTimer.secondsLeft}
      progress={turnTimer.progress}
      helperText={helpText}
      isUrgent={isUrgent}
      className="absolute bottom-[31%] left-1/2 z-30 w-[min(58%,340px)] -translate-x-1/2 max-sm:bottom-[34%] max-sm:w-[min(70%,285px)]"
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
  return (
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

            <TurnActionTimerBox turnTimer={turnTimer} />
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
            return <BoardTile key={index} tile={tile} index={index} playersOnTile={tilePlayers} ownerPlayer={ownerPlayer} houses={tileState.houses} hotel={tileState.hotel} isStepped={steppedOnTile === index} onClick={handleTileOpen} />;
          })}
        </div>
      </div>
    </main>
  );
}
