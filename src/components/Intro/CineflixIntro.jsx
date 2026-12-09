import React, { useEffect, useState, useCallback } from 'react';
import './CineflixIntro.css';

const FUR_CLASSES = Array.from({ length: 31 }, (_, i) => `fur-${31 - i}`);
const LAMP_CLASSES = Array.from({ length: 28 }, (_, i) => `lamp-${i + 1}`);

function EffectBrush() {
  return (
    <div className="effect-brush">
      {FUR_CLASSES.map((cls) => (
        <span key={cls} className={cls} />
      ))}
    </div>
  );
}

export default function CineflixIntro({ onFinish }) {
  const [exiting, setExiting] = useState(false);

  const finishIntro = useCallback(() => {
    if (exiting) return;
    setExiting(true);
    onFinish?.();
  }, [exiting, onFinish]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const timer = window.setTimeout(
      () => finishIntro(),
      prefersReducedMotion ? 600 : 4000
    );

    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finishIntro();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [finishIntro]);

  return (
    <div id="container" onClick={finishIntro} role="presentation">
      {/* Edit the letter attr to: C, N, E, T, F, L, I or X */}
      <netflixintro letter="C">
        <div className="helper-1">
          <EffectBrush />
          <div className="effect-lumieres">
            {LAMP_CLASSES.map((cls) => (
              <span key={cls} className={cls} />
            ))}
          </div>
        </div>
        <div className="helper-2">
          <EffectBrush />
        </div>
        <div className="helper-3">
          <EffectBrush />
        </div>
        <div className="helper-4">
          <EffectBrush />
        </div>
      </netflixintro>
    </div>
  );
}
