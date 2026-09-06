import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Нативная обёртка. Установите зависимости перед сборкой под платформы:
 *   npm i @capacitor/core @capacitor/preferences @capacitor/haptics @capacitor/status-bar
 *   npm i -D @capacitor/cli @capacitor/android @capacitor/ios
 *   npx cap add android && npx cap add ios
 * Плагины подхватываются игрой в рантайме через window.Capacitor.Plugins —
 * веб-сборка от них не зависит.
 */
const config: CapacitorConfig = {
  appId: 'app.vibecoder.idle',
  appName: 'Вайбкодер',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  android: { minSdkVersion: 24, allowMixedContent: false },
  ios: { contentInset: 'always', preferredContentMode: 'mobile' },
  plugins: {
    Keyboard: { resize: 'body', resizeOnFullScreen: true },
    StatusBar: { style: 'DARK', backgroundColor: '#0B1020', overlaysWebView: false },
  },
};

export default config;
