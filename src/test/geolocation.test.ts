import { describe, expect, it } from "vitest";
import {
  classifyLocationError,
  isAndroid,
  isNativeApp,
  locationSettingsUrl,
  LOCATION_SETTINGS_INTENT,
  LOCATION_SETTINGS_SCHEME,
} from "@/lib/geolocation";

const WEBVIEW_UA = "Mozilla/5.0 (Linux; Android 13; Pixel 6; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120 Mobile Safari/537.36";
const CHROME_UA = "Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36";

describe("location-off prompt", () => {
  it("treats an unavailable position as device location being off", () => {
    expect(classifyLocationError(2)).toBe("off");
  });

  it("treats a blocked permission as a permission issue", () => {
    expect(classifyLocationError(1)).toBe("denied");
  });

  it("treats a slow fix as a timeout", () => {
    expect(classifyLocationError(3)).toBe("timeout");
  });

  it("opens the device location settings screen inside the APK", () => {
    expect(locationSettingsUrl(true)).toBe(LOCATION_SETTINGS_SCHEME);
  });

  it("uses the Android settings shortcut in a browser", () => {
    expect(locationSettingsUrl(false)).toBe(LOCATION_SETTINGS_INTENT);
  });

  it("detects the packaged Capacitor WebView", () => {
    expect(isNativeApp(WEBVIEW_UA)).toBe(true);
    expect(isNativeApp(CHROME_UA)).toBe(false);
  });

  it("only offers the settings shortcut on Android", () => {
    expect(isAndroid(CHROME_UA)).toBe(true);
    expect(isAndroid("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15")).toBe(false);
  });
});
