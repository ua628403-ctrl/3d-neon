import React from 'react';
import { SaveData } from '../types/game';

interface MainMenuProps {
  save: SaveData;
  onPlayNow: () => void;
  onOpenLevels: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  save,
  onPlayNow,
  onOpenLevels,
  onOpenShop,
  onOpenSettings,
}) => {
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  const rank = 1 + Math.floor(save.xp / 200);
  const sectorLabel = `Play Sector ${String(save.unlockedLevel).padStart(2, '0')}`;

  return (
    <main
      id="screen-menu"
      className="relative z-30 min-h-screen flex flex-col justify-between p-gutter-lg sm:p-gutter-xl bg-surface-container-lowest/75"
    >
      {/* Top Bar: Profile & Currencies */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-md bg-surface-container border border-outline-variant">
          <span className="material-symbols-outlined text-primary text-title-md">sports_esports</span>
          <div>
            <p className="font-label text-label-sm text-on-surface-variant uppercase">Runner Rank</p>
            <p id="menu-xp" className="font-mono text-mono-md text-primary tabular-nums">
              {`LVL ${rank} • ${save.xp} XP`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <div className="px-gutter-md py-gutter-xs rounded-md bg-surface-container border border-outline-variant flex items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-warning text-title-md">monetization_on</span>
            <span id="menu-coins" className="font-mono text-mono-md text-warning tabular-nums">
              {save.coins}
            </span>
          </div>
          <div className="px-gutter-md py-gutter-xs rounded-md bg-surface-container border border-outline-variant flex items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-tertiary text-title-md">star</span>
            <span id="menu-stars" className="font-mono text-mono-md text-tertiary tabular-nums">
              {`${totalStars} / 300`}
            </span>
          </div>
          <button
            id="btn-open-settings"
            type="button"
            aria-label="Open settings"
            onClick={onOpenSettings}
            className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-bright transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">settings</span>
          </button>
        </div>
      </div>

      {/* Center Hero */}
      <section className="my-auto py-gutter-xl flex flex-col items-center text-center gap-gutter-lg max-w-2xl mx-auto">
        <span
          role="status"
          className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-surface-container-high border border-outline-variant text-secondary font-label text-label-sm uppercase tracking-widest"
        >
          <span>100 Sectors • Skill-Based 3D Arcade</span>
        </span>

        <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-on-surface uppercase tracking-wider text-balance">
          IMPOSSIBLE CHALLENGE
        </h1>

        <p className="font-body text-body-md text-on-surface-variant max-w-prose text-pretty">
          Dash, double-jump, and slide across glowing neon gauntlets. Dodge rotating blades, crumbling bridges, and molten lava to conquer all 100 sectors.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-gutter-md w-full">
          <button
            id="btn-play-now"
            type="button"
            onClick={onPlayNow}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded bg-primary-container text-on-primary-container font-label text-label-lg uppercase tracking-wider transition-transform duration-state-change ease-state-change hover:brightness-110 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              play_arrow
            </span>
            <span id="btn-play-label">{sectorLabel}</span>
          </button>

          <button
            id="btn-open-levels"
            type="button"
            onClick={onOpenLevels}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg uppercase tracking-wider transition-colors duration-state-change ease-state-change hover:bg-surface-bright active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              grid_view
            </span>
            <span>100 Sectors</span>
          </button>

          <button
            id="btn-open-shop"
            type="button"
            onClick={onOpenShop}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-secondary-container text-on-secondary-container font-label text-label-lg uppercase tracking-wider transition-transform duration-state-change ease-state-change hover:brightness-110 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              palette
            </span>
            <span>Skins &amp; Trails</span>
          </button>
        </div>
      </section>

      {/* Footer Controls Hint */}
      <footer className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-md border-t border-outline-variant/50 text-on-surface-variant">
        <p className="font-body text-body-sm">
          Desktop: Arrow Keys / WASD to Move • Space to Jump / Double Jump • Down / Shift to Slide
        </p>
        <p className="font-body text-body-sm">
          Mobile: On-Screen Touch Controls Enabled
        </p>
      </footer>
    </main>
  );
};
