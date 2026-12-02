import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.vms.meae",
  appName: "VMS Nepal",
  webDir: "public",
  server: {
    url: "https://vms-nepal.lovable.app",
    cleartext: false,
    allowNavigation: [
      "vms-nepal.lovable.app",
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