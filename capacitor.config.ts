import type { CapacitorConfig } from "@capacitor/cli";
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");

const config: CapacitorConfig = {
  appId: "com.jmro.familyfinance",
  appName: "Finanzas Familiares",
  webDir: "dist",
  server: { androidScheme: "https", cleartext: true },
  plugins: {
    GoogleAuth: {
      scopes: ["profile", "email"],
      serverClientId: process.env.VITE_GOOGLE_CLIENT_ID ?? "",
      forceCodeForRefreshToken: true,
    },
  },
};

export default config;
