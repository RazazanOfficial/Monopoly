import ModalTileInfo from '../ModalTileInfo.jsx';
import TimerStatusBox from '../ui/TimerStatusBox.jsx';

export default function PendingPrompt({ pendingTile, pendingBuy, currentPlayer, nowMs, onBuy, onSkip, onAuction, boardRect }) {
  if (!pendingTile || !currentPlayer) return null;
  const remainingMs = Math.max(0, (pendingBuy?.endsAt || 0) - nowMs);
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const durationMs = pendingBuy?.durationMs || 20000;
  const progress = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));
  const auctionDisabled = Boolean(pendingBuy?.auctionDisabled);
  const isTimeWarning = secondsLeft > 0 && secondsLeft <= 5;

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
        <TimerStatusBox
          label="فرصت خرید"
          secondsLeft={secondsLeft}
          progress={progress}
          helperText="پایان زمان یعنی رد خودکار ملک."
          isUrgent={isTimeWarning}
          compact
          className="w-full"
        />
      )}
      actions={[
        { key: 'buy', label: 'خرید ملک', onClick: onBuy, variant: 'success' },
        { key: 'skip', label: 'رد کردن', onClick: onSkip, variant: 'neutral' },
        { key: 'auction', label: auctionDisabled ? 'مزایده غیرفعال' : 'شروع مزایده', onClick: onAuction, variant: 'warning', disabled: auctionDisabled },
      ]}
    />
  );
}
