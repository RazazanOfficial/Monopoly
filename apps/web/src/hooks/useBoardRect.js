import { useEffect, useState } from 'react';

export function useBoardRect(boardRef) {
  const [boardRect, setBoardRect] = useState(null);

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
  }, [boardRef]);

  return boardRect;
}
