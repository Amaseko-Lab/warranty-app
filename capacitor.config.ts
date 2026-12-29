import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.amasekolab.warranties',
  appName: 'Covered',
  webDir: 'dist',
  // Debug logging would print what is typed into the app.
  loggingBehavior: 'none',
  android: { allowMixedContent: false },
  // Light icons on the system bars; the page itself keeps clear of them (viewport-fit=cover).
  plugins: { SystemBars: { style: 'DARK', initialViewportFitValueHint: 'cover' } },
};

export default config;
