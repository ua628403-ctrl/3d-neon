import React from 'react';
import { SKINS } from '../data/gameData';
import { SaveData, SkinDef } from '../types/game';

interface ShopScreenProps {
  save: SaveData;
  onBack: () => void;
  onEquipSkin: (skinId: string) => void;
  onPurchaseSkin: (skin: SkinDef) => void;
}

export const ShopScreen: React.FC<ShopScreenProps> = ({
  save,
  onBack,
  onEquipSkin,
  onPurchaseSkin,
}) => {
  return (
    <section
      id="screen-shop"
      className="relative z-30 min-h-screen p-gutter-lg sm:p-gutter-xl bg-surface/95 flex flex-col gap-gutter-lg"
    >
      <header className="flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <button
            id="btn-shop-back"
            type="button"
            aria-label="Back to main menu"
            onClick={onBack}
            className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-bright transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">arrow_back</span>
          </button>
          <div>
            <h2 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface uppercase">
              Runner Skins
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Cosmetic upgrades earned with skill &amp; coins (zero pay-to-win)
            </p>
          </div>
        </div>
        <div className="px-gutter-md py-gutter-xs rounded-md bg-surface-container border border-outline-variant flex items-center gap-gutter-xs">
          <span className="material-symbols-outlined text-warning text-title-md">monetization_on</span>
          <span id="shop-coins" className="font-mono text-mono-md text-warning tabular-nums">
            {save.coins}
          </span>
        </div>
      </header>

      <div id="shop-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md max-w-5xl">
        {SKINS.map((skin) => {
          const owned = save.unlockedSkins.includes(skin.id);
          const equipped = save.activeSkin === skin.id;
          const canBuy = save.coins >= skin.price;
          const hexColor = `#${skin.color.toString(16).padStart(6, '0')}`;

          return (
            <article
              key={skin.id}
              className={`p-gutter-md rounded-md bg-surface-container border ${
                equipped ? 'border-primary-container' : 'border-outline-variant'
              } flex flex-col justify-between gap-gutter-md`}
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <div>
                  <h3 className="font-title text-title-md text-on-surface">{skin.name}</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">{skin.desc}</p>
                </div>
                <span
                  className="w-8 h-8 rounded-full border border-outline-variant shrink-0"
                  style={{ backgroundColor: hexColor }}
                />
              </div>

              {equipped ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-gutter-xs rounded bg-success text-on-success font-label text-label-lg uppercase whitespace-nowrap"
                >
                  Equipped
                </button>
              ) : owned ? (
                <button
                  type="button"
                  onClick={() => onEquipSkin(skin.id)}
                  className="w-full py-gutter-xs rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg uppercase hover:bg-surface-bright whitespace-nowrap cursor-pointer"
                >
                  Equip
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => canBuy && onPurchaseSkin(skin)}
                  className={
                    canBuy
                      ? 'w-full py-gutter-xs rounded bg-primary-container text-on-primary-container font-label text-label-lg uppercase hover:brightness-110 whitespace-nowrap cursor-pointer'
                      : 'w-full py-gutter-xs rounded bg-surface-container-low text-outline font-label text-label-lg uppercase opacity-60 cursor-not-allowed whitespace-nowrap'
                  }
                >
                  {`Unlock • ${skin.price} Coins`}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
