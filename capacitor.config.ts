import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vedaspark.spotlight360',
  appName: 'Spotlight360',
  webDir: 'dist',
  plugins: {
    SystemBars: {
      style: 'LIGHT',
      hidden: false,
      insetsHandling: 'disable'
    }
  }
};

export default config;
