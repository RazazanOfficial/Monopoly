import ModalTileInfo from '../ModalTileInfo.jsx';

export default function PendingPrompt({ pendingTile, currentPlayer, onBuy, onSkip, onAuction, boardRect }) {
  if (!pendingTile || !currentPlayer) return null;

  return (
    <ModalTileInfo
      tile={pendingTile}
      isOpen={true}
      onClose={null}
      originRect={null}
      boardRect={boardRect}
      mode="pending"
      subtitle={`فرصت خرید برای بازیکن ${currentPlayer.playerId}`}
      note="این ملک را می‌توانی بخری، از آن بگذری، یا وارد مزایده‌ی عمومی کنی."
      actions={[
        { key: 'buy', label: 'خرید ملک', onClick: onBuy, variant: 'success' },
        { key: 'skip', label: 'رد کردن', onClick: onSkip, variant: 'neutral' },
        { key: 'auction', label: 'شروع مزایده', onClick: onAuction, variant: 'warning' },
      ]}
    />
  );
}
