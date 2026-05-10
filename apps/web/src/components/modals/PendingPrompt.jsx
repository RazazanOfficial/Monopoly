import ModalTileInfo from '../ModalTileInfo.jsx';
import { GAME_TIMERS_MS } from '../../game/rules.js';

export default function PendingPrompt({ pendingTile, pendingBuy, currentPlayer, nowMs, onBuy, onSkip, onAuction, boardRect }) {
  if (!pendingTile || !currentPlayer) return null;
  const remainingMs = Math.max(0, (pendingBuy?.endsAt || 0) - nowMs);
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const durationMs = pendingBuy?.durationMs || GAME_TIMERS_MS.buyPrompt;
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
      note={`${Math.round(GAME_TIMERS_MS.buyPrompt / 1000)} ثانیه فرصت خرید داری؛ پایان زمان یعنی رد خودکار ملک.`}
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
