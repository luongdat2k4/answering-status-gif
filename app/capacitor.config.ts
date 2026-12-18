import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.remine.companion',
  appName: 'Remine',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
