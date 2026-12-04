import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.vms.meae",
  appName: "VMS Nepal",
  webDir: "dist/client",
  server: {
    androidScheme: "https",
    cleartext: false,
    allowNavigation: [
      "*.supabase.co",
      "accounts.google.com",
      "drive.google.com",
      "docs.google.com",
    ],
  },
  android: {
    backgroundColor: "#000000",
    allowMixedContent: false,
  },
};

export default config;