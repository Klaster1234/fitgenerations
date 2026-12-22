import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Permanent once the first build is uploaded to App Store Connect.
  appId: 'pl.zieloneslaskie.fgst',
  appName: 'Smart TrAIner',
  // Holds only the offline screen; the app itself is loaded from server.url.
  webDir: 'native-shell',
  server: {
    url: 'https://fgst.zieloneslaskie.pl',
    errorPath: 'index.html',
  },
};

export default config;
