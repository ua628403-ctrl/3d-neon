import React from 'react';
import { ModalState } from '../types/game';

interface GameModalProps {
  modal: ModalState;
}

export const GameModal: React.FC<GameModalProps> = ({ modal }) => {
  if (!modal.open) return null;

  return (
    <div
      id="modal-backdrop"
      className="fixed inset-0 z-40 bg-surface-dim/85 flex items-center justify-center p-gutter-md"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-lg bg-surface-container border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-start justify-between gap-gutter-md">
          <div>
            <span
              id="modal-badge"
              className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-full bg-surface-container-high text-primary font-label text-label-sm uppercase mb-gutter-xs"
            >
              {modal.badge}
            </span>
            <h2 id="modal-title" className="font-headline text-headline-md text-on-surface uppercase">
              {modal.title}
            </h2>
          </div>
        </header>

        <p id="modal-desc" className="font-body text-body-md text-on-surface-variant">
          {modal.desc}
        </p>

        {modal.showStats && (
          <div
            id="modal-stats"
            className="grid grid-cols-3 gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-outline-variant text-center"
          >
            <div>
              <p className="font-label text-label-sm text-on-surface-variant uppercase">Time</p>
              <p id="stat-time" className="font-mono text-mono-md text-primary tabular-nums">
                {modal.time}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant uppercase">Coins</p>
              <p id="stat-coins" className="font-mono text-mono-md text-warning tabular-nums">
                {modal.coins}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant uppercase">Stars</p>
              <p id="stat-stars" className="font-mono text-mono-md text-tertiary">
                {modal.stars}
              </p>
            </div>
          </div>
        )}

        <footer id="modal-actions" className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs">
          {modal.actions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={act.onClick}
              className={
                act.variant === 'primary'
                  ? 'px-gutter-lg py-gutter-sm rounded bg-primary-container text-on-primary-container font-label text-label-lg uppercase tracking-wider hover:brightness-110 whitespace-nowrap cursor-pointer'
                  : 'px-gutter-md py-gutter-sm rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg uppercase tracking-wider hover:bg-surface-bright whitespace-nowrap cursor-pointer'
              }
            >
              {act.label}
            </button>
          ))}
        </footer>
      </div>
    </div>
  );
};
