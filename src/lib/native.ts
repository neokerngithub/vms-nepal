import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Network } from "@capacitor/network";
import { StatusBar, Style } from "@capacitor/status-bar";
import { supabase } from "@/integrations/supabase/client";
import type { Theme } from "@/lib/theme";

export const NATIVE_AUTH_SCHEME = "com.vms.meae";
export const NATIVE_AUTH_REDIRECT_URL = `${NATIVE_AUTH_SCHEME}://login-callback`;

export function isCapacitorNative(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}

export async function syncNativeStatusBar(theme: Theme): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: theme === "dark" ? "#000000" : "#ffffff" });
    await StatusBar.setStyle({ style: theme === "dark" ? Style.Dark : Style.Light });
  } catch {
    // Ignore on platforms where StatusBar is unavailable
  }
}

export async function openNativeOAuth(url: string): Promise<boolean> {
  if (!isCapacitorNative()) return false;
  await Browser.open({ url, windowName: "_self" });
  return true;
}

/** Parse tokens or PKCE code from com.vms.meae://login-callback and hydrate session. */
export async function handleNativeAuthUrl(url: string): Promise<boolean> {
  if (!url.startsWith(NATIVE_AUTH_REDIRECT_URL)) return false;
  try {
    const parsed = new URL(url);
    const code = parsed.searchParams.get("code");
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      await Browser.close().catch(() => {});
      return !error;
    }
    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");
    if (accessToken && refreshToken) {
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      await Browser.close().catch(() => {});
      return !error;
    }
  } catch {
    // Ignore malformed deep-link URLs
  }
  return false;
}

export function subscribeNativeAppLifecycle(callbacks: {
  onAuthDeepLink?: () => void;
  onResume?: () => void;
  onConnectivityChange?: (connected: boolean) => void;
}): () => void {
  if (!isCapacitorNative()) return () => {};
  const cleanups: Array<() => void> = [];

  void App.addListener("appUrlOpen", async ({ url }) => {
    if (await handleNativeAuthUrl(url)) {
      callbacks.onAuthDeepLink?.();
    }
  }).then((handle) => cleanups.push(() => void handle.remove()));

  void App.addListener("appStateChange", ({ isActive }) => {
    if (isActive) callbacks.onResume?.();
  }).then((handle) => cleanups.push(() => void handle.remove()));

  void Network.getStatus()
    .then((status) => callbacks.onConnectivityChange?.(status.connected))
    .catch(() => {});

  void Network.addListener("networkStatusChange", (status) => {
    callbacks.onConnectivityChange?.(status.connected);
  }).then((handle) => cleanups.push(() => void handle.remove()));

  return () => {
    for (const fn of cleanups) fn();
  };
}

export function subscribeNativeBackButton(onBack: () => boolean): () => void {
  if (!isCapacitorNative()) return () => {};
  let remove: (() => void) | null = null;
  void App.addListener("backButton", ({ canGoBack }) => {
    if (onBack()) return;
    if (canGoBack) {
      window.history.back();
      return;
    }
    void App.minimizeApp().catch(() => App.exitApp());
  }).then((handle) => {
    remove = () => void handle.remove();
  });
  return () => remove?.();
}