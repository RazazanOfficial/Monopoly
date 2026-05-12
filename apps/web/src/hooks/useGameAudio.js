import { useEffect, useRef } from 'react';
import { SOUND_FILES } from '../config/gameUi.js';

export function useGameAudio(prefersReducedMotion, audioSettings = {}) {
  const audioContextRef = useRef(null);
  const soundBuffersRef = useRef({});
  const soundAvailabilityRef = useRef({});
  const timerTickSourceRef = useRef(null);
  const timerTickSynthNodesRef = useRef([]);
  const sfxVolumeRef = useRef(audioSettings.sfxVolume ?? 1);

  useEffect(() => {
    const numeric = Number(audioSettings.sfxVolume);
    sfxVolumeRef.current = Number.isFinite(numeric) ? Math.max(0, Math.min(1, numeric)) : 1;
  }, [audioSettings.sfxVolume]);

  const getSfxVolume = () => Math.max(0, Math.min(1, Number(sfxVolumeRef.current) || 0));

  useEffect(() => {
    let cancelled = false;

    const preloadSounds = async () => {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = audioContextRef.current || new AudioCtx();
      if (!audioContextRef.current) audioContextRef.current = ctx;

      const decodeBuffer = (arrayBuffer) => new Promise((resolve, reject) => {
        const copy = arrayBuffer.slice(0);
        const maybePromise = ctx.decodeAudioData(copy, resolve, reject);
        if (maybePromise && typeof maybePromise.then === 'function') maybePromise.then(resolve).catch(reject);
      });

      await Promise.all(
        Object.entries(SOUND_FILES).map(async ([key, url]) => {
          try {
            const response = await window.fetch(url);
            if (!response.ok) throw new Error(`missing sound: ${url}`);
            const arrayBuffer = await response.arrayBuffer();
            const buffer = await decodeBuffer(arrayBuffer);
            if (cancelled) return;
            soundBuffersRef.current[key] = buffer;
            soundAvailabilityRef.current[key] = true;
          } catch {
            if (!cancelled) soundAvailabilityRef.current[key] = false;
          }
        }),
      );
    };

    preloadSounds();
    return () => {
      cancelled = true;
    };
  }, []);

  const ensureAudioContext = async () => {
    if (typeof window === 'undefined' || prefersReducedMotion) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioContextRef.current) audioContextRef.current = new AudioCtx();
    if (audioContextRef.current.state === 'suspended') {
      try {
        await audioContextRef.current.resume();
      } catch {
        return null;
      }
    }
    return audioContextRef.current;
  };

  const synthTone = (configurations) => {
    const ctx = audioContextRef.current;
    const sfxVolume = getSfxVolume();
    if (!ctx || prefersReducedMotion || sfxVolume <= 0) return;
    const base = ctx.currentTime;

    configurations.forEach((config, index) => {
      const now = base + (config.delay || 0) + index * (config.gap || 0);
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = config.type || 'triangle';
      oscillator.frequency.setValueAtTime(config.from, now);
      if (config.to) oscillator.frequency.exponentialRampToValueAtTime(config.to, now + config.duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime((config.peak ?? 0.04) * sfxVolume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + config.duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(now);
      oscillator.stop(now + config.duration + 0.02);
    });
  };

  const stopTimerTickSound = () => {
    const source = timerTickSourceRef.current;
    if (source) {
      try {
        source.stop();
      } catch {
        // The source may have already ended.
      }
      try {
        source.disconnect();
      } catch {
        // Ignore disconnect errors from completed nodes.
      }
      timerTickSourceRef.current = null;
    }

    timerTickSynthNodesRef.current.forEach(({ oscillator, gain }) => {
      try {
        oscillator.stop();
      } catch {
        // The oscillator may have already ended.
      }
      try {
        oscillator.disconnect();
        gain.disconnect();
      } catch {
        // Ignore disconnect errors from completed nodes.
      }
    });
    timerTickSynthNodesRef.current = [];
  };

  const playBufferedSound = (key, { volume = 0.2, rate = 1 } = {}) => {
    const ctx = audioContextRef.current;
    const buffer = soundBuffersRef.current[key];
    const sfxVolume = getSfxVolume();
    if (sfxVolume <= 0) return true;
    if (!ctx || !buffer || prefersReducedMotion || ctx.state !== 'running') return false;
    try {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      gain.gain.value = volume * sfxVolume;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(ctx.currentTime);
      return true;
    } catch {
      return false;
    }
  };

  const playStepTick = () => {
    if (playBufferedSound('tileStep', { volume: 0.18 })) return;
    synthTone([{ from: 860, to: 420, duration: 0.07, peak: 0.035 }]);
  };

  const playDiceRollSound = () => {
    if (playBufferedSound('diceRoll', { volume: 0.24 })) return;
    synthTone([
      { from: 540, to: 240, duration: 0.11, peak: 0.035, type: 'square' },
      { from: 760, to: 300, duration: 0.1, peak: 0.03, type: 'triangle', delay: 0.06 },
      { from: 620, to: 210, duration: 0.1, peak: 0.028, type: 'triangle', delay: 0.13 },
    ]);
  };

  const playDoubleSound = () => {
    if (playBufferedSound('diceDouble', { volume: 0.23 })) return;
    synthTone([
      { from: 820, to: 1180, duration: 0.12, peak: 0.03, type: 'triangle' },
      { from: 980, to: 1420, duration: 0.15, peak: 0.026, type: 'triangle', delay: 0.08 },
    ]);
  };

  const playBuyPromptSound = () => {
    if (playBufferedSound('buyPrompt', { volume: 0.22 })) return;
    synthTone([
      { from: 520, to: 760, duration: 0.13, peak: 0.032 },
      { from: 760, to: 980, duration: 0.16, peak: 0.03, delay: 0.08 },
    ]);
  };

  const playCardRevealSound = () => {
    if (playBufferedSound('cardReveal', { volume: 0.22 })) return;
    synthTone([
      { from: 420, to: 620, duration: 0.1, peak: 0.024, type: 'triangle' },
      { from: 630, to: 920, duration: 0.14, peak: 0.022, type: 'triangle', delay: 0.06 },
    ]);
  };

  const playMoneySound = (amount) => {
    const preferredKey = amount >= 0 ? 'moneyGain' : 'moneyLoss';
    if (playBufferedSound(preferredKey, { volume: amount >= 0 ? 0.22 : 0.2 })) return;

    if (amount >= 0) {
      synthTone([
        { from: 560, to: 720, duration: 0.12, peak: 0.03 },
        { from: 780, to: 1040, duration: 0.16, peak: 0.028, delay: 0.08 },
      ]);
      return;
    }

    synthTone([
      { from: 520, to: 320, duration: 0.16, peak: 0.03, type: 'sawtooth' },
      { from: 320, to: 190, duration: 0.18, peak: 0.022, type: 'triangle', delay: 0.07 },
    ]);
  };

  const playJailSound = () => {
    if (playBufferedSound('jailHit', { volume: 0.24 })) return;
    synthTone([
      { from: 280, to: 180, duration: 0.11, peak: 0.04, type: 'square' },
      { from: 160, to: 120, duration: 0.13, peak: 0.028, type: 'triangle', delay: 0.06 },
    ]);
  };


  const playAuctionBidSound = () => {
    if (playBufferedSound('auctionBid', { volume: 0.22 })) return;
    synthTone([
      { from: 620, to: 820, duration: 0.11, peak: 0.026, type: 'triangle' },
      { from: 840, to: 1060, duration: 0.12, peak: 0.022, type: 'triangle', delay: 0.06 },
    ]);
  };

  const playAuctionWithdrawSound = () => {
    if (playBufferedSound('auctionWithdraw', { volume: 0.2 })) return;
    synthTone([
      { from: 460, to: 300, duration: 0.13, peak: 0.026, type: 'triangle' },
      { from: 330, to: 220, duration: 0.14, peak: 0.02, type: 'sine', delay: 0.06 },
    ]);
  };

  const playAuctionWinSound = () => {
    if (playBufferedSound('auctionWin', { volume: 0.25 })) return;
    synthTone([
      { from: 520, to: 760, duration: 0.12, peak: 0.032, type: 'triangle' },
      { from: 780, to: 1120, duration: 0.15, peak: 0.03, type: 'triangle', delay: 0.08 },
      { from: 1040, to: 1320, duration: 0.18, peak: 0.026, type: 'triangle', delay: 0.18 },
    ]);
  };

  const playAutoRollSound = () => {
    if (playBufferedSound('autoRoll', { volume: 0.22 })) return;
    synthTone([
      { from: 520, to: 740, duration: 0.09, peak: 0.028, type: 'triangle' },
      { from: 680, to: 420, duration: 0.12, peak: 0.025, type: 'triangle', delay: 0.08 },
    ]);
  };

  const playAutoEndTurnSound = () => {
    if (playBufferedSound('autoEndTurn', { volume: 0.22 })) return;
    synthTone([
      { from: 420, to: 280, duration: 0.14, peak: 0.03, type: 'triangle' },
      { from: 320, to: 210, duration: 0.16, peak: 0.022, type: 'sine', delay: 0.08 },
    ]);
  };

  const playPurchaseSkipSound = () => {
    if (playBufferedSound('purchaseSkip', { volume: 0.24 })) return;
    synthTone([
      { from: 520, to: 330, duration: 0.15, peak: 0.032, type: 'triangle' },
      { from: 350, to: 210, duration: 0.2, peak: 0.025, type: 'sine', delay: 0.09 },
    ]);
  };

  const playTimerTickSound = () => {
    const ctx = audioContextRef.current;
    const buffer = soundBuffersRef.current.timerTick;
    const sfxVolume = getSfxVolume();

    stopTimerTickSound();
    if (sfxVolume <= 0) return;

    if (ctx && buffer && !prefersReducedMotion && ctx.state === 'running') {
      try {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        gain.gain.value = 0.18 * sfxVolume;
        source.connect(gain);
        gain.connect(ctx.destination);
        source.onended = () => {
          if (timerTickSourceRef.current === source) timerTickSourceRef.current = null;
          try {
            source.disconnect();
            gain.disconnect();
          } catch {
            // Ignore cleanup errors from completed nodes.
          }
        };
        timerTickSourceRef.current = source;
        source.start(ctx.currentTime);
        return;
      } catch {
        timerTickSourceRef.current = null;
      }
    }

    if (!ctx || prefersReducedMotion || sfxVolume <= 0) return;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(980, now);
    oscillator.frequency.exponentialRampToValueAtTime(760, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.026 * sfxVolume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    timerTickSynthNodesRef.current = [{ oscillator, gain }];
    oscillator.onended = () => {
      timerTickSynthNodesRef.current = timerTickSynthNodesRef.current.filter((node) => node.oscillator !== oscillator);
      try {
        oscillator.disconnect();
        gain.disconnect();
      } catch {
        // Ignore cleanup errors from completed nodes.
      }
    };
    oscillator.start(now);
    oscillator.stop(now + 0.075);
  };

  return {
    ensureAudioContext,
    playStepTick,
    playDiceRollSound,
    playDoubleSound,
    playBuyPromptSound,
    playCardRevealSound,
    playMoneySound,
    playJailSound,
    playAuctionBidSound,
    playAuctionWithdrawSound,
    playAuctionWinSound,
    playAutoRollSound,
    playAutoEndTurnSound,
    playPurchaseSkipSound,
    playTimerTickSound,
    stopTimerTickSound,
  };
}
