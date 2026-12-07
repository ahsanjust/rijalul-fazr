import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "bond.rijalul_fazr.app",
  appName: "Rijalul Fazr",
  webDir: "www",
  server: {
    url: "https://www.rijalul-fazr.bond/dashboard?apk=3",
    errorPath: "offline.html",
    allowNavigation: [
      "www.rijalul-fazr.bond",
      "rijalul-fazr.bond",
      "*.supabase.co"
    ]
  },
  android: {
    backgroundColor: "#0e3f2d",
    allowMixedContent: false,
    captureInput: false,
    webContentsDebuggingEnabled: false
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 250,
      launchFadeOutDuration: 150,
      backgroundColor: "#0e3f2d",
      androidScaleType: "CENTER_CROP",
      showSpinner: false
    }
  }
};

export default config;
