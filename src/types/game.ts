export type TouchMode = 'auto' | 'on' | 'off';

export type ScreenType = 'menu' | 'levels' | 'shop' | 'settings' | 'gameplay';

export type GameState = 'menu' | 'playing' | 'paused' | 'failed' | 'won';

export interface SaveData {
  unlockedLevel: number;
  coins: number;
  xp: number;
  stars: Record<number, number>;
  bestTimes: Record<number, number>;
  unlockedSkins: string[];
  activeSkin: string;
  sfx: boolean;
  music: boolean;
  touchMode: TouchMode;
}

export interface SkinDef {
  id: string;
  name: string;
  color: number;
  emissive: number;
  price: number;
  desc: string;
}

export type TierName =
  | 'BEGINNER'
  | 'EASY'
  | 'MEDIUM'
  | 'HARD'
  | 'EXPERT'
  | 'IMPOSSIBLE';

export interface TierDef {
  name: TierName;
  min: number;
  max: number;
  color: string;
}

export type PlatformType = 'solid' | 'moving' | 'falling' | 'finish';

export interface PlatformData {
  x: number;
  y: number;
  w: number;
  h: number;
  d: number;
  type: PlatformType;
  color: number;
  moveAxis?: 'x' | 'y';
  moveAmp?: number;
  moveSpeed?: number;
  phase?: number;
}

export type HazardType = 'spike' | 'rotator' | 'wall';

export interface HazardData {
  type: HazardType;
  x: number;
  y: number;
  speed?: number;
  len?: number;
  baseY?: number;
  phase?: number;
}

export interface CoinData {
  x: number;
  y: number;
  collected: boolean;
}

export interface CheckpointData {
  x: number;
  y: number;
  activated: boolean;
}

export interface LevelData {
  level: number;
  tier: TierDef;
  isBoss: boolean;
  platforms: PlatformData[];
  hazards: HazardData[];
  coins: CoinData[];
  checkpoints: CheckpointData[];
  finish: { x: number; y: number };
  parTime: number;
}

export interface ModalAction {
  label: string;
  variant: 'primary' | 'tertiary';
  onClick: () => void;
}

export interface ModalState {
  open: boolean;
  badge: string;
  title: string;
  desc: string;
  showStats: boolean;
  time?: string;
  coins?: string;
  stars?: string;
  actions: ModalAction[];
}

export interface HudSnapshot {
  levelNum: number;
  tierName: string;
  isBoss: boolean;
  runCoins: number;
  elapsed: number;
}
