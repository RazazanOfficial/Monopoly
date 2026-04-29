import BoardTile from '../BoardTile.jsx';
import Dice3D from '../Dice3D.jsx';
import PendingPrompt from '../modals/PendingPrompt.jsx';
import CenterDeck from './CenterDeck.jsx';
import { boardData } from '../constants.jsx';
import { formatBurstAmount, getLogToneStyle } from '../../utils/gameUi.js';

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
  handlePrimaryAction,
  actionDisabled,
  primaryButtonLabel,
  gameState,
  pendingTile,
  activePlayer,
  boardRect,
  commitGameState,
  buyPendingProperty,
  skipPendingProperty,
  startPendingPropertyAuction,
  displayPositions,
  steppedOnTile,
  handleTileOpen,
}) {
  return (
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
              <div
                key={burst.id}
                className={`pointer-events-none absolute z-30 text-sm font-black md:text-base ${burst.amount > 0 ? 'text-emerald-300' : 'text-rose-300'} animate-money-burst`}
                style={{ ...getBurstStyle(burst.tileIndex), transform: 'translate(-50%, -50%)' }}
              >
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

            <div className="absolute bottom-[8%] left-1/2 z-20 flex w-[min(52%,310px)] -translate-x-1/2 flex-col items-center rounded-[28px] border border-white/15 bg-slate-950/60 px-4 py-4 shadow-[0_24px_60px_rgba(2,6,23,0.45)] backdrop-blur-xl md:px-5">
              <div className="mt-2 flex items-center gap-6 md:gap-8">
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
            return (
              <BoardTile
                key={index}
                tile={tile}
                index={index}
                playersOnTile={tilePlayers}
                ownerPlayer={ownerPlayer}
                houses={tileState.houses}
                hotel={tileState.hotel}
                isStepped={steppedOnTile === index}
                onClick={handleTileOpen}
              />
            );
          })}
        </div>
      </div>
    </main>
  );
}
