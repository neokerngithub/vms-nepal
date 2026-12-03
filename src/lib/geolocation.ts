export type LocationIssue = "off" | "denied" | "timeout" | "unsupported";

const MESSAGES: Record<LocationIssue, string> = {
  off: "Device location is turned off.",
  denied: "Location access was blocked.",
  timeout: "Getting your location took too long.",
  unsupported: "Location is not available on this device.",
};

/** Handled by VmsSettingsPlugin inside the packaged Android app. */
export const LOCATION_SETTINGS_SCHEME = "vmssettings://location";
/** Handled by Chrome / Android browsers on the web build. */
export const LOCATION_SETTINGS_INTENT = "intent:#Intent;action=android.settings.LOCATION_SOURCE_SETTINGS;end";

export class LocationError extends Error {
  readonly issue: LocationIssue;
  constructor(issue: LocationIssue) {
    super(MESSAGES[issue]);
    this.name = "LocationError";
    this.issue = issue;
  }
}

/** GeolocationPositionError codes: 1 = blocked, 2 = services off / no fix, 3 = timeout. */
export function classifyLocationError(code?: number): LocationIssue {
  if (code === 1) return "denied";
  if (code === 3) return "timeout";
  return "off";
}

export function getCurrentLocation(options: PositionOptions = {}): Promise<GeolocationCoordinates> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new LocationError("unsupported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve(p.coords),
      (err) => reject(new LocationError(classifyLocationError(err.code))),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000, ...options },
    );
  });
}

function ua(fallback = ""): string {
  return typeof navigator !== "undefined" ? navigator.userAgent : fallback;
}

/** True inside the Capacitor APK (native bridge injected, or an Android WebView). */
export function isNativeApp(userAgent = ua()): boolean {
  if (typeof window === "undefined") return false;
  if ((window as { Capacitor?: unknown }).Capacitor) return true;
  return /; wv[);]/.test(userAgent);
}

export function isAndroid(userAgent = ua()): boolean {
  return /android/i.test(userAgent);
}

export function locationSettingsUrl(native = isNativeApp()): string {
  return native ? LOCATION_SETTINGS_SCHEME : LOCATION_SETTINGS_INTENT;
}

/** Whether tapping "Open Location Settings" can actually reach a settings screen. */
export function canOpenLocationSettings(): boolean {
  return isNativeApp() || isAndroid();
}

export function openLocationSettings(native = isNativeApp()): boolean {
  if (typeof window === "undefined") return false;
  if (!native && !isAndroid()) return false;
  window.location.href = locationSettingsUrl(native);
  return true;
}
