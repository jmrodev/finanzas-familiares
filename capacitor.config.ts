import type { CapacitorConfig } from "@capacitor/cli";
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");

const config: CapacitorConfig = {
  appId: "com.jmro.familyfinance",
  appName: "Finanzas Familiares",
  webDir: "dist",
  server: { androidScheme: "https", cleartext: true },
  plugins: {
    LocalNotifications: { smallIcon: "ic_stat_aviso", iconColor: "#2563EB" },
    GoogleAuth: {
      scopes: ["profile", "email"],
      serverClientId: process.env.VITE_GOOGLE_CLIENT_ID ?? "",
      forceCodeForRefreshToken: true,
    },
  },
};

export default config;
