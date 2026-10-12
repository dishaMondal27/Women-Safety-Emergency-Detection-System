import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.saathsure.app",
  appName: "SaathSure",
  webDir: "public",
  server: {
    // If CAP_SERVER_URL is provided, native webview loads the deployed Next.js site directly
    url: process.env.CAP_SERVER_URL || undefined,
    cleartext: process.env.NODE_ENV === "development",
    androidScheme: "https",
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    LocalNotifications: {
      smallIcon: "ic_stat_icon_config_sample",
      iconColor: "#5B2A86",
      sound: "beep.wav",
    },
    BackgroundGeolocation: {
      // Configuration for persistent notification in Android
    },
  },
};

export default config;
