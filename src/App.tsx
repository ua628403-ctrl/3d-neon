import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameModal } from './components/GameModal';
import { GameplayHUD } from './components/GameplayHUD';
import { LevelSelectScreen } from './components/LevelSelectScreen';
import { MainMenu } from './components/MainMenu';
import { SettingsScreen } from './components/SettingsScreen';
import { ShopScreen } from './components/ShopScreen';
import { defaultSave, loadSave, writeSave } from './data/gameData';
import { NeonArcadeEngine } from './engine/NeonArcadeEngine';
import {
  hideAdMobBanner,
  initializeAdMob,
  prepareAdMobAd,
  showAdMobAdOnEvent,
  showAdMobBanner,
} from './services/admob';
import {
  HudSnapshot,
  LevelData,
  ModalState,
  SaveData,
  ScreenType,
  SkinDef,
  TouchMode,
} from './types/game';

const CLOSED_MODAL: ModalState = {
  open: false,
  badge: '',
  title: '',
  desc: '',
  showStats: false,
  actions: [],
};

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<ScreenType>('menu');
  const [hud, setHud] = useState<HudSnapshot>({
    levelNum: 1,
    tierName: 'BEGINNER',
    isBoss: false,
    runCoins: 0,
    elapsed: 0,
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(CLOSED_MODAL);
  const [contextLost, setContextLost] = useState(false);
  const [windowWidth, setWindowWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<NeonArcadeEngine | null>(null);
  const saveRef = useRef<SaveData>(save);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveRef.current = save;
    soundEngine.setPreferences(save.sfx, save.music);
  }, [save]);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    void initializeAdMob();
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (screen === 'gameplay') {
      void hideAdMobBanner();
    } else {
      void showAdMobBanner();
    }
  }, [screen]);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      writeSave(next);
      saveRef.current = next;
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 1500);
  }, []);

  const returnToMenu = useCallback(() => {
    soundEngine.click();
    setModal(CLOSED_MODAL);
    engineRef.current?.returnToMenu();
    setScreen('menu');
  }, []);

  const startLevel = useCallback((levelNum: number) => {
    soundEngine.click();
    setModal(CLOSED_MODAL);
    setScreen('gameplay');
    engineRef.current?.startLevel(levelNum, saveRef.current.activeSkin);
    void prepareAdMobAd();
  }, []);

  const openLevelSelect = useCallback(() => {
    soundEngine.click();
    setModal(CLOSED_MODAL);
    engineRef.current?.returnToMenu();
    setScreen('levels');
  }, []);

  const handlePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || engine.gameState !== 'playing') return;
    soundEngine.click();
    engine.pause();
    const lvl = engine.currentLevelNum;
    setModal({
      open: true,
      badge: `SECTOR ${String(lvl).padStart(2, '0')}`,
      title: 'Game Paused',
      desc: 'Resume your run, restart the sector, or return to the main menu.',
      showStats: false,
      actions: [
        { label: 'Menu', variant: 'tertiary', onClick: returnToMenu },
        { label: 'Restart', variant: 'tertiary', onClick: () => startLevel(lvl) },
        {
          label: 'Resume',
          variant: 'primary',
          onClick: () => {
            setModal(CLOSED_MODAL);
            engineRef.current?.resume();
          },
        },
      ],
    });
  }, [returnToMenu, startLevel]);

  const handlePlayerFail = useCallback(
    (levelNum: number) => {
      void showAdMobAdOnEvent();
      setModal({
        open: true,
        badge: `SECTOR ${String(levelNum).padStart(2, '0')}`,
        title: 'Sector Failed',
        desc: 'You hit a hazard or fell into the neon lava. Retry from your last checkpoint or restart the sector.',
        showStats: false,
        actions: [
          { label: 'Menu', variant: 'tertiary', onClick: returnToMenu },
          {
            label: 'Respawn',
            variant: 'primary',
            onClick: () => {
              setModal(CLOSED_MODAL);
              engineRef.current?.respawnAtCheckpoint();
            },
          },
        ],
      });
    },
    [returnToMenu],
  );

  const handlePlayerWin = useCallback(
    ({
      levelNum,
      levelData,
      elapsed,
      runCoins,
    }: {
      levelNum: number;
      levelData: LevelData;
      elapsed: number;
      runCoins: number;
    }) => {
      const timeRounded = Math.round(elapsed * 10) / 10;
      let starsEarned = 1;
      if (elapsed <= levelData.parTime * 1.35) starsEarned = 2;
      if (elapsed <= levelData.parTime && runCoins >= Math.floor(levelData.coins.length * 0.5)) {
        starsEarned = 3;
      }

      const coinReward = 15 + runCoins * 5 + starsEarned * 5;
      const xpReward = 40 + starsEarned * 20;

      updateSave((prev) => {
        const nextStars = { ...prev.stars };
        nextStars[levelNum] = Math.max(nextStars[levelNum] || 0, starsEarned);

        const nextBestTimes = { ...prev.bestTimes };
        if (!nextBestTimes[levelNum] || timeRounded < nextBestTimes[levelNum]) {
          nextBestTimes[levelNum] = timeRounded;
        }

        const nextUnlocked =
          levelNum >= prev.unlockedLevel && levelNum < 100
            ? levelNum + 1
            : prev.unlockedLevel;

        return {
          ...prev,
          coins: prev.coins + coinReward,
          xp: prev.xp + xpReward,
          stars: nextStars,
          bestTimes: nextBestTimes,
          unlockedLevel: nextUnlocked,
        };
      });

      void showAdMobAdOnEvent();
      setModal({
        open: true,
        badge: `${levelData.tier.name} • CLEARED`,
        title: `Sector ${String(levelNum).padStart(2, '0')} Complete`,
        desc: 'Personal best and rewards saved to your runner profile.',
        showStats: true,
        time: `${timeRounded.toFixed(1)}s`,
        coins: `+${coinReward}`,
        stars: '★'.repeat(starsEarned) + '☆'.repeat(3 - starsEarned),
        actions: [
          { label: 'Menu', variant: 'tertiary', onClick: returnToMenu },
          { label: 'Replay', variant: 'tertiary', onClick: () => startLevel(levelNum) },
          levelNum < 100
            ? {
                label: 'Next Sector',
                variant: 'primary',
                onClick: () => startLevel(levelNum + 1),
              }
            : { label: '100 Sectors', variant: 'primary', onClick: openLevelSelect },
        ],
      });
    },
    [openLevelSelect, returnToMenu, startLevel, updateSave],
  );

  // Mount Three.js engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new NeonArcadeEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onCheckpointToast: (msg) => showToast(msg),
      onPlayerFail: (lvl) => handlePlayerFail(lvl),
      onPlayerWin: (res) => handlePlayerWin(res),
      onContextLostChange: (lost) => setContextLost(lost),
    });

    engineRef.current = engine;
    engine.setSkin(saveRef.current.activeSkin);

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
      soundEngine.dispose();
    };
  }, [handlePlayerFail, handlePlayerWin, showToast]);

  // Global keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.keys.right = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'ShiftLeft') {
        engine.keys.slide = true;
      }
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (!e.repeat) engine.triggerJump();
        if (engine.gameState === 'playing') e.preventDefault();
      }
      if (e.code === 'KeyR' && engine.gameState === 'playing') {
        startLevel(engine.currentLevelNum);
      }
      if (e.code === 'Escape' && engine.gameState === 'playing') {
        handlePause();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.keys.right = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'ShiftLeft') {
        engine.keys.slide = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handlePause, startLevel]);

  const shouldShowTouch =
    save.touchMode === 'on'
      ? true
      : save.touchMode === 'off'
        ? false
        : (typeof window !== 'undefined' && 'ontouchstart' in window) || windowWidth < 900;

  return (
    <div id="app-root" className="relative w-full min-h-screen overflow-hidden bg-surface-container-lowest">
      {/* 3D WebGL Canvas Layer */}
      <div id="canvas-wrap" className="absolute inset-0 z-0">
        <canvas ref={canvasRef} id="game-canvas" />
      </div>

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 bg-surface-container-lowest/95 flex items-center justify-center p-gutter-lg text-center">
          <div className="max-w-md rounded-lg bg-surface-container border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-on-surface uppercase">
              3D Renderer Interrupted
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Waiting for graphics context to restore. Your progress is safely stored.
            </p>
          </div>
        </div>
      )}

      {/* Gameplay HUD */}
      {screen === 'gameplay' && (
        <GameplayHUD
          hud={hud}
          toastMessage={toastMessage}
          showTouchControls={shouldShowTouch}
          onRestart={() => startLevel(hud.levelNum)}
          onPause={handlePause}
          onHoldControl={(key, active) => {
            if (engineRef.current) {
              engineRef.current.keys[key] = active;
            }
          }}
          onJump={() => engineRef.current?.triggerJump()}
        />
      )}

      {/* Main Menu Overlay */}
      {screen === 'menu' && (
        <MainMenu
          save={save}
          onPlayNow={() => startLevel(save.unlockedLevel)}
          onOpenLevels={openLevelSelect}
          onOpenShop={() => {
            soundEngine.click();
            setScreen('shop');
          }}
          onOpenSettings={() => {
            soundEngine.click();
            setScreen('settings');
          }}
        />
      )}

      {/* Level Selection Overlay */}
      {screen === 'levels' && (
        <LevelSelectScreen
          save={save}
          onBack={returnToMenu}
          onSelectLevel={startLevel}
          onFilterClick={() => soundEngine.click()}
        />
      )}

      {/* Shop / Skins Overlay */}
      {screen === 'shop' && (
        <ShopScreen
          save={save}
          onBack={returnToMenu}
          onEquipSkin={(skinId: string) => {
            soundEngine.click();
            updateSave((prev) => ({ ...prev, activeSkin: skinId }));
            engineRef.current?.setSkin(skinId);
          }}
          onPurchaseSkin={(skin: SkinDef) => {
            soundEngine.win();
            updateSave((prev) => {
              if (prev.coins < skin.price || prev.unlockedSkins.includes(skin.id)) return prev;
              return {
                ...prev,
                coins: prev.coins - skin.price,
                unlockedSkins: [...prev.unlockedSkins, skin.id],
                activeSkin: skin.id,
              };
            });
            engineRef.current?.setSkin(skin.id);
          }}
        />
      )}

      {/* Settings Overlay */}
      {screen === 'settings' && (
        <SettingsScreen
          save={save}
          onBack={returnToMenu}
          onToggleSfx={() => {
            const nextSfx = !save.sfx;
            updateSave((prev) => ({ ...prev, sfx: nextSfx }));
            soundEngine.setPreferences(nextSfx, save.music);
            if (nextSfx) soundEngine.click();
          }}
          onToggleMusic={() => {
            const nextMusic = !save.music;
            updateSave((prev) => ({ ...prev, music: nextMusic }));
            soundEngine.setPreferences(save.sfx, nextMusic);
            soundEngine.click();
          }}
          onCycleTouchMode={() => {
            const order: TouchMode[] = ['auto', 'on', 'off'];
            const next = order[(order.indexOf(save.touchMode) + 1) % order.length];
            updateSave((prev) => ({ ...prev, touchMode: next }));
            soundEngine.click();
          }}
          onResetSave={() => {
            const fresh: SaveData = {
              ...defaultSave,
              stars: {},
              bestTimes: {},
              unlockedSkins: [...defaultSave.unlockedSkins],
            };
            writeSave(fresh);
            saveRef.current = fresh;
            setSave(fresh);
            engineRef.current?.setSkin(fresh.activeSkin);
            soundEngine.click();
            returnToMenu();
          }}
        />
      )}

      {/* Pause / Failed / Completed Modal */}
      <GameModal modal={modal} />
    </div>
  );
}
