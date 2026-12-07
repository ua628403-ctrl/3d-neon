import React from 'react';
import { HudSnapshot } from '../types/game';

interface GameplayHUDProps {
  hud: HudSnapshot;
  toastMessage: string | null;
  showTouchControls: boolean;
  onRestart: () => void;
  onPause: () => void;
  onHoldControl: (key: 'left' | 'right' | 'slide', active: boolean) => void;
  onJump: () => void;
}

export const GameplayHUD: React.FC<GameplayHUDProps> = ({
  hud,
  toastMessage,
  showTouchControls,
  onRestart,
  onPause,
  onHoldControl,
  onJump,
}) => {
  const levelLabel = `LVL ${String(hud.levelNum).padStart(2, '0')}`;
  const tierLabel = `${hud.tierName}${hud.isBoss ? ' BOSS' : ''}`;

  const bindHoldHandlers = (key: 'left' | 'right' | 'slide') => ({
    onTouchStart: (e: React.TouchEvent) => {
      e.preventDefault();
      onHoldControl(key, true);
    },
    onTouchEnd: (e: React.TouchEvent) => {
      e.preventDefault();
      onHoldControl(key, false);
    },
    onTouchCancel: (e: React.TouchEvent) => {
      e.preventDefault();
      onHoldControl(key, false);
    },
    onMouseDown: (e: React.MouseEvent) => {
      e.preventDefault();
      onHoldControl(key, true);
    },
    onMouseUp: (e: React.MouseEvent) => {
      e.preventDefault();
      onHoldControl(key, false);
    },
    onMouseLeave: () => {
      onHoldControl(key, false);
    },
  });

  return (
    <>
      {/* Top Gameplay HUD */}
      <header
        id="hud-top"
        className="absolute top-0 left-0 right-0 z-20 p-gutter-md flex items-center justify-between gap-gutter-sm pointer-events-none"
      >
        <div className="flex items-center gap-gutter-sm pointer-events-auto">
          <div className="px-gutter-md py-gutter-xs rounded-md bg-surface-container/90 border border-outline-variant flex items-center gap-gutter-sm">
            <span id="hud-level-num" className="font-mono text-mono-md text-primary tabular-nums">
              {levelLabel}
            </span>
            <span
              id="hud-tier-badge"
              className="px-gutter-sm py-gutter-xs rounded-full bg-surface-container-high text-primary font-label text-label-sm uppercase tracking-wider whitespace-nowrap"
            >
              {tierLabel}
            </span>
          </div>
          <div className="hidden sm:flex px-gutter-md py-gutter-xs rounded-md bg-surface-container/90 border border-outline-variant items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-warning text-title-md">monetization_on</span>
            <span id="hud-coins" className="font-mono text-mono-md text-warning tabular-nums">
              {hud.runCoins}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm pointer-events-auto">
          <div className="px-gutter-md py-gutter-xs rounded-md bg-surface-container/90 border border-outline-variant flex items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-primary text-title-md">timer</span>
            <span id="hud-timer" className="font-mono text-mono-md text-on-surface tabular-nums">
              {`${hud.elapsed.toFixed(1)}s`}
            </span>
          </div>
          <button
            id="btn-hud-retry"
            type="button"
            aria-label="Restart level"
            onClick={onRestart}
            className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-high border border-outline-variant text-on-surface transition-colors duration-state-change ease-state-change hover:bg-surface-bright active:scale-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">replay</span>
          </button>
          <button
            id="btn-hud-pause"
            type="button"
            aria-label="Pause game"
            onClick={onPause}
            className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-high border border-outline-variant text-on-surface transition-colors duration-state-change ease-state-change hover:bg-surface-bright active:scale-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">pause</span>
          </button>
        </div>
      </header>

      {/* Checkpoint Toast */}
      {toastMessage && (
        <div
          id="hud-toast"
          className="absolute top-20 left-1/2 -translate-x-1/2 z-20 px-gutter-md py-gutter-xs rounded-full bg-success text-on-success font-label text-label-lg uppercase tracking-wider pointer-events-none"
        >
          {toastMessage}
        </div>
      )}

      {/* On-Screen Touch / Arcade Controls */}
      {showTouchControls && (
        <div
          id="touch-controls"
          className="absolute bottom-0 left-0 right-0 z-20 p-gutter-lg flex items-end justify-between pointer-events-none"
        >
          {/* Left / Right D-Pad */}
          <div className="flex items-center gap-gutter-sm pointer-events-auto">
            <button
              id="ctrl-left"
              type="button"
              aria-label="Move left"
              {...bindHoldHandlers('left')}
              className="w-16 h-16 rounded-full bg-surface-container-high/85 border border-outline-variant text-on-surface flex items-center justify-center active:bg-primary-container active:text-on-primary-container transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-md">arrow_back</span>
            </button>
            <button
              id="ctrl-right"
              type="button"
              aria-label="Move right"
              {...bindHoldHandlers('right')}
              className="w-16 h-16 rounded-full bg-surface-container-high/85 border border-outline-variant text-on-surface flex items-center justify-center active:bg-primary-container active:text-on-primary-container transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-md">arrow_forward</span>
            </button>
          </div>

          {/* Slide & Jump Buttons */}
          <div className="flex items-center gap-gutter-sm pointer-events-auto">
            <button
              id="ctrl-slide"
              type="button"
              aria-label="Slide"
              {...bindHoldHandlers('slide')}
              className="w-14 h-14 rounded-full bg-surface-container-high/85 border border-outline-variant text-secondary flex items-center justify-center active:bg-secondary-container active:text-on-secondary-container transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md">south</span>
            </button>
            <button
              id="ctrl-jump"
              type="button"
              aria-label="Jump"
              onTouchStart={(e) => {
                e.preventDefault();
                onJump();
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                onJump();
              }}
              className="w-20 h-20 rounded-full bg-primary-container/90 text-on-primary-container font-label text-label-lg uppercase flex flex-col items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-md">arrow_upward</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
