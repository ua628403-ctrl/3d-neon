export interface AdMobConfig {
  appId: string;
  adUnitId: string;
}

export const ADMOB_CONFIG: AdMobConfig = {
  appId: import.meta.env.VITE_ADMOB_APP_ID || 'ca-app-pub-8486670421901723~5011953710',
  adUnitId: import.meta.env.VITE_ADMOB_AD_UNIT_ID || 'ca-app-pub-8486670421901723/8906579657',
};
