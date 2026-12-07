import React, { useState } from 'react';
import { getTier, TIERS } from '../data/gameData';
import { SaveData, TierName } from '../types/game';

interface LevelSelectScreenProps {
  save: SaveData;
  onBack: () => void;
  onSelectLevel: (levelNum: number) => void;
  onFilterClick: () => void;
}

type TierFilter = 'ALL' | TierName;

export const LevelSelectScreen: React.FC<LevelSelectScreenProps> = ({
  save,
  onBack,
  onSelectLevel,
  onFilterClick,
}) => {
  const [activeTierFilter, setActiveTierFilter] = useState<TierFilter>('ALL');

  const filterTabs: TierFilter[] = ['ALL', ...TIERS.map((t) => t.name)];
  const levelNumbers = Array.from({ length: 100 }, (_, idx) => idx + 1);

  return (
    <section
      id="screen-levels"
      className="relative z-30 min-h-screen p-gutter-lg sm:p-gutter-xl bg-surface/95 flex flex-col gap-gutter-lg"
    >
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <button
            id="btn-levels-back"
            type="button"
            aria-label="Back to main menu"
            onClick={onBack}
            className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-bright transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">arrow_back</span>
          </button>
          <div>
            <h2 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface uppercase">
              Select Sector
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              100 progressive courses across 6 difficulty tiers
            </p>
          </div>
        </div>

        <div id="tier-tabs" className="flex flex-wrap items-center gap-gutter-xs">
          {filterTabs.map((name) => {
            const isActive = activeTierFilter === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  onFilterClick();
                  setActiveTierFilter(name);
                }}
                className={
                  isActive
                    ? 'px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer'
                    : 'px-gutter-md py-gutter-xs rounded-full bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm uppercase hover:bg-surface-bright whitespace-nowrap shrink-0 cursor-pointer'
                }
              >
                {name}
              </button>
            );
          })}
        </div>
      </header>

      <div
        id="levels-grid"
        className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-gutter-sm overflow-y-auto max-h-[72vh] pr-gutter-xs"
      >
        {levelNumbers.map((lvl) => {
          const tier = getTier(lvl);
          if (activeTierFilter !== 'ALL' && tier.name !== activeTierFilter) {
            return null;
          }
          const unlocked = lvl <= save.unlockedLevel;
          const stars = save.stars[lvl] || 0;
          const best = save.bestTimes[lvl];

          return (
            <button
              key={lvl}
              type="button"
              disabled={!unlocked}
              onClick={() => unlocked && onSelectLevel(lvl)}
              className={
                unlocked
                  ? 'p-gutter-md rounded-md bg-surface-container border border-outline-variant flex flex-col gap-gutter-xs text-left hover:border-primary-container hover:bg-surface-container-high transition-colors cursor-pointer'
                  : 'p-gutter-md rounded-md bg-surface-container-low border border-outline-variant/40 flex flex-col gap-gutter-xs text-left opacity-50 cursor-not-allowed'
              }
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`font-mono text-mono-md tabular-nums ${
                    unlocked ? 'text-primary' : 'text-outline'
                  }`}
                >
                  {String(lvl).padStart(2, '0')}
                </span>
                <span className="font-label text-label-sm text-warning">
                  {unlocked ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : 'LOCKED'}
                </span>
              </div>
              <span className={`font-label text-label-sm ${tier.color} uppercase`}>
                {tier.name}
                {lvl % 20 === 0 ? ' ★ BOSS' : ''}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                {best ? `Best: ${best.toFixed(1)}s` : unlocked ? 'Ready' : 'Locked'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
