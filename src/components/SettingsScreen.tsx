import React from 'react';
import { SaveData } from '../types/game';

interface SettingsScreenProps {
  save: SaveData;
  onBack: () => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onCycleTouchMode: () => void;
  onResetSave: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  save,
  onBack,
  onToggleSfx,
  onToggleMusic,
  onCycleTouchMode,
  onResetSave,
}) => {
  return (
    <section
      id="screen-settings"
      className="relative z-30 min-h-screen p-gutter-lg sm:p-gutter-xl bg-surface/95 flex flex-col gap-gutter-lg"
    >
      <header className="flex items-center gap-gutter-md">
        <button
          id="btn-settings-back"
          type="button"
          aria-label="Back to main menu"
          onClick={onBack}
          className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-bright transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md">arrow_back</span>
        </button>
        <h2 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface uppercase">
          Settings
        </h2>
      </header>

      <div className="max-w-lg flex flex-col gap-gutter-md">
        <div className="p-gutter-md rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-gutter-md">
          <div>
            <p className="font-title text-title-md text-on-surface">Sound Effects</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Jump, coin, checkpoint, and victory audio
            </p>
          </div>
          <button
            id="toggle-sfx"
            type="button"
            onClick={onToggleSfx}
            className="px-gutter-md py-gutter-xs rounded bg-primary-container text-on-primary-container font-label text-label-lg uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            {save.sfx ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="p-gutter-md rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-gutter-md">
          <div>
            <p className="font-title text-title-md text-on-surface">Arcade SynthPulse</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Procedural background rhythm
            </p>
          </div>
          <button
            id="toggle-music"
            type="button"
            onClick={onToggleMusic}
            className="px-gutter-md py-gutter-xs rounded bg-primary-container text-on-primary-container font-label text-label-lg uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            {save.music ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="p-gutter-md rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-gutter-md">
          <div>
            <p className="font-title text-title-md text-on-surface">On-Screen Touch Pad</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Show virtual D-pad and jump controls
            </p>
          </div>
          <button
            id="toggle-touch"
            type="button"
            onClick={onCycleTouchMode}
            className="px-gutter-md py-gutter-xs rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            {save.touchMode.toUpperCase()}
          </button>
        </div>

        <div className="p-gutter-md rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-gutter-md">
          <div>
            <p className="font-title text-title-md text-error">Reset Local Progress</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Clear saved stars, coins, and unlocked sectors
            </p>
          </div>
          <button
            id="btn-reset-save"
            type="button"
            onClick={onResetSave}
            className="px-gutter-md py-gutter-xs rounded bg-error-container text-on-error-container font-label text-label-lg uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>
    </section>
  );
};
