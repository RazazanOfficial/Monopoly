import { useEffect, useRef, useState } from 'react';
import { STORAGE_KEY } from '../config/gameUi.js';
import { createInitialGameState, hydrateSavedState } from '../game/engine.js';

const getInitialState = () => {
  if (typeof window === 'undefined') return createInitialGameState({ playerCount: 4 });
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    return hydrateSavedState(parsed) || createInitialGameState({ playerCount: 4 });
  } catch {
    return createInitialGameState({ playerCount: 4 });
  }
};

export function usePersistentGameState() {
  const initialGameRef = useRef(null);
  if (!initialGameRef.current) initialGameRef.current = getInitialState();

  const [gameState, setGameState] = useState(initialGameRef.current);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
  }, [gameState]);

  return { gameState, setGameState, initialState: initialGameRef.current };
}
