import { ADMOB_CONFIG } from '../config/admob';

interface CapacitorAdMobPlugin {
  initialize?: (options?: { initializeForTesting?: boolean }) => Promise<void>;
  showBanner?: (options: { adId: string; position?: string; margin?: number }) => Promise<void>;
  hideBanner?: () => Promise<void>;
  prepareInterstitial?: (options: { adId: string }) => Promise<void>;
  showInterstitial?: () => Promise<void>;
}

interface AndroidAdMobBridge {
  initialize?: (appId: string) => void;
  showBanner?: (adUnitId: string) => void;
  hideBanner?: () => void;
  loadInterstitial?: (adUnitId: string) => void;
  showInterstitial?: (adUnitId: string) => void;
}

interface AdMobWindow extends Window {
  Capacitor?: {
    Plugins?: {
      AdMob?: CapacitorAdMobPlugin;
    };
  };
  AndroidAdMob?: AndroidAdMobBridge;
}

let initialized = false;
let runsSinceLastAd = 0;

function getNativeBridges(): {
  capAdMob?: CapacitorAdMobPlugin;
  androidAdMob?: AndroidAdMobBridge;
} {
  if (typeof window === 'undefined') return {};
  const w = window as AdMobWindow;
  return {
    capAdMob: w.Capacitor?.Plugins?.AdMob,
    androidAdMob: w.AndroidAdMob,
  };
}

export async function initializeAdMob(): Promise<void> {
  if (initialized) return;
  initialized = true;
  const { capAdMob, androidAdMob } = getNativeBridges();

  try {
    if (capAdMob?.initialize) {
      await capAdMob.initialize();
    }
    if (androidAdMob?.initialize) {
      androidAdMob.initialize(ADMOB_CONFIG.appId);
    }
  } catch {
    // Native bridge unavailable or initialization deferred
  }
}

export async function showAdMobBanner(): Promise<void> {
  const { capAdMob, androidAdMob } = getNativeBridges();
  try {
    if (capAdMob?.showBanner) {
      await capAdMob.showBanner({
        adId: ADMOB_CONFIG.adUnitId,
        position: 'BOTTOM_CENTER',
        margin: 0,
      });
    } else if (androidAdMob?.showBanner) {
      androidAdMob.showBanner(ADMOB_CONFIG.adUnitId);
    }
  } catch {
    // Ignore when running outside native container
  }
}

export async function hideAdMobBanner(): Promise<void> {
  const { capAdMob, androidAdMob } = getNativeBridges();
  try {
    if (capAdMob?.hideBanner) {
      await capAdMob.hideBanner();
    } else if (androidAdMob?.hideBanner) {
      androidAdMob.hideBanner();
    }
  } catch {
    // Ignore when running outside native container
  }
}

export async function prepareAdMobAd(): Promise<void> {
  const { capAdMob, androidAdMob } = getNativeBridges();
  try {
    if (capAdMob?.prepareInterstitial) {
      await capAdMob.prepareInterstitial({ adId: ADMOB_CONFIG.adUnitId });
    } else if (androidAdMob?.loadInterstitial) {
      androidAdMob.loadInterstitial(ADMOB_CONFIG.adUnitId);
    }
  } catch {
    // Ignore when running outside native container
  }
}

export async function showAdMobAdOnEvent(): Promise<void> {
  runsSinceLastAd += 1;
  if (runsSinceLastAd < 2) return;
  runsSinceLastAd = 0;

  const { capAdMob, androidAdMob } = getNativeBridges();
  try {
    if (capAdMob?.showInterstitial) {
      await capAdMob.showInterstitial();
    } else if (androidAdMob?.showInterstitial) {
      androidAdMob.showInterstitial(ADMOB_CONFIG.adUnitId);
    }
  } catch {
    // Ignore when running outside native container
  }
}
