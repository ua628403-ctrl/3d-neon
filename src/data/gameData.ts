import {
  CheckpointData,
  CoinData,
  HazardData,
  LevelData,
  PlatformData,
  SaveData,
  SkinDef,
  TierDef,
} from '../types/game';

export const STORAGE_KEY = 'impossible_challenge_save_v1';

export const defaultSave: SaveData = {
  unlockedLevel: 1,
  coins: 50,
  xp: 0,
  stars: {},
  bestTimes: {},
  unlockedSkins: ['cyan'],
  activeSkin: 'cyan',
  sfx: true,
  music: true,
  touchMode: 'auto',
};

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultSave, stars: {}, bestTimes: {}, unlockedSkins: [...defaultSave.unlockedSkins] };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...defaultSave,
      ...parsed,
      stars: { ...(parsed.stars ?? {}) },
      bestTimes: { ...(parsed.bestTimes ?? {}) },
      unlockedSkins: Array.isArray(parsed.unlockedSkins) ? [...parsed.unlockedSkins] : [...defaultSave.unlockedSkins],
    };
  } catch {
    return { ...defaultSave, stars: {}, bestTimes: {}, unlockedSkins: [...defaultSave.unlockedSkins] };
  }
}

export function writeSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export const SKINS: SkinDef[] = [
  { id: 'cyan', name: 'Cyber Cyan', color: 0x00F0FF, emissive: 0x00848D, price: 0, desc: 'Standard neon runner suit.' },
  { id: 'magenta', name: 'Hot Magenta', color: 0xFF2A85, emissive: 0x8F0045, price: 40, desc: 'High-voltage pink overdrive.' },
  { id: 'purple', name: 'Ultraviolet', color: 0x9D4EDD, emissive: 0x4C007D, price: 80, desc: 'Deep void plasma armor.' },
  { id: 'gold', name: 'Solar Gold', color: 0xFFD600, emissive: 0x806B00, price: 150, desc: 'Championship arcade finish.' },
  { id: 'emerald', name: 'Matrix Pulse', color: 0x00E676, emissive: 0x005C2E, price: 220, desc: 'Hyper-grid emerald core.' },
  { id: 'white', name: 'Phantom Core', color: 0xE1E1F2, emissive: 0x5C5D6B, price: 320, desc: 'Pure prism runner.' },
];

export const TIERS: TierDef[] = [
  { name: 'BEGINNER', min: 1, max: 15, color: 'text-primary' },
  { name: 'EASY', min: 16, max: 30, color: 'text-success' },
  { name: 'MEDIUM', min: 31, max: 50, color: 'text-warning' },
  { name: 'HARD', min: 51, max: 70, color: 'text-secondary' },
  { name: 'EXPERT', min: 71, max: 85, color: 'text-tertiary' },
  { name: 'IMPOSSIBLE', min: 86, max: 100, color: 'text-error' },
];

export function getTier(lvl: number): TierDef {
  for (let i = 0; i < TIERS.length; i++) {
    if (lvl >= TIERS[i].min && lvl <= TIERS[i].max) return TIERS[i];
  }
  return TIERS[0];
}

function seededRand(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return function () {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function buildLevelData(lvl: number): LevelData {
  const rand = seededRand(lvl * 137);
  const tier = getTier(lvl);
  const isBoss = lvl % 20 === 0;
  const segmentCount = Math.min(26, 7 + Math.floor(lvl * 0.2) + (isBoss ? 4 : 0));
  const platforms: PlatformData[] = [];
  const hazards: HazardData[] = [];
  const coins: CoinData[] = [];
  const checkpoints: CheckpointData[] = [];

  // Start platform
  platforms.push({ x: 0, y: 0, w: 7, h: 1, d: 4.5, type: 'solid', color: 0x00F0FF });
  let cursorX = 5.5;
  let cursorY = 0;

  for (let i = 0; i < segmentCount; i++) {
    const gap = 2.0 + rand() * Math.min(3.4, 1.3 + lvl * 0.025);
    const dy = (rand() - 0.42) * Math.min(2.8, 1.0 + lvl * 0.02);
    cursorX += gap;
    cursorY = Math.max(-2, Math.min(6, cursorY + dy));

    const w = Math.max(2.6, 5.2 - lvl * 0.022 + rand() * 1.8);
    let pType: PlatformData['type'] = 'solid';
    let pColor = 0x00F0FF;

    if (lvl >= 10 && rand() < 0.24) {
      pType = 'moving';
      pColor = 0x9D4EDD;
    } else if (lvl >= 25 && rand() < 0.2) {
      pType = 'falling';
      pColor = 0xFFD600;
    }

    platforms.push({
      x: cursorX + w / 2,
      y: cursorY,
      w,
      h: 0.9,
      d: 4.0,
      type: pType,
      color: pColor,
      moveAxis: rand() > 0.5 ? 'y' : 'x',
      moveAmp: 1.2 + rand() * 1.4,
      moveSpeed: 1.4 + rand() * (0.8 + lvl * 0.015),
      phase: rand() * Math.PI * 2,
    });

    // Coin above platform
    if (rand() < 0.72) {
      coins.push({ x: cursorX + w / 2, y: cursorY + 1.6 + rand() * 0.8, collected: false });
    }

    // Checkpoints mid-level
    if (i === Math.floor(segmentCount / 2)) {
      checkpoints.push({ x: cursorX + w / 2, y: cursorY + 0.5, activated: false });
    }

    // Hazards scaled by level
    if (lvl >= 6 && pType === 'solid' && w > 3.2 && rand() < Math.min(0.65, 0.18 + lvl * 0.006)) {
      const hRoll = rand();
      if (lvl >= 31 && hRoll < 0.35) {
        hazards.push({ type: 'rotator', x: cursorX + w / 2, y: cursorY + 1.5, speed: 1.8 + lvl * 0.025, len: 2.2 });
      } else if (lvl >= 51 && hRoll < 0.6) {
        hazards.push({ type: 'wall', x: cursorX + w / 2, y: cursorY + 1.4, baseY: cursorY + 1.4, speed: 2.2 + lvl * 0.02, phase: rand() * 6 });
      } else {
        hazards.push({ type: 'spike', x: cursorX + w / 2, y: cursorY + 0.65 });
      }
    }

    cursorX += w;
  }

  // Finish platform & portal
  cursorX += 2.6;
  platforms.push({ x: cursorX + 3, y: cursorY, w: 6, h: 1, d: 4.5, type: 'finish', color: 0x00E676 });
  const finishPortal = { x: cursorX + 3.5, y: cursorY + 1.7 };

  return {
    level: lvl,
    tier,
    isBoss,
    platforms,
    hazards,
    coins,
    checkpoints,
    finish: finishPortal,
    parTime: Math.round(segmentCount * 1.45),
  };
}
