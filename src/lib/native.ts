import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Network } from "@capacitor/network";
import { StatusBar, Style } from "@capacitor/status-bar";
import { supabase } from "@/integrations/supabase/client";
import type { Theme } from "@/lib/theme";

export const NATIVE_AUTH_REDIRECT_URL = "com.vms.meae://login-callback";
export const PUBLISHED_ORIGIN = "https://vms-nepal.lovable.app";
const ATTEMPT_KEY = "vms-native-auth-attempt";
export function isCapacitorNative(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}
export async function syncNativeStatusBar(theme: Theme): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: theme === "dark" ? "#000000" : "#ffffff" });
    await StatusBar.setStyle({ style: theme === "dark" ? Style.Dark : Style.Light });
  } catch { /* Native bar is optional on unsupported platforms. */ }
}
export async function openNativeOAuth(): Promise<void> {
  const nonce = [...crypto.getRandomValues(new Uint8Array(32))].map((n) => n.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(ATTEMPT_KEY, JSON.stringify({ nonce, startedAt: Date.now() }));
  // Only online sign-in uses the published broker page. App launch never loads this origin.
  await Browser.open({ url: `${PUBLISHED_ORIGIN}/native-auth?attempt=${nonce}` });
}
export function validNativeAuthReturn(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "com.vms.meae:" || parsed.hostname !== "login-callback" || (parsed.pathname !== "" && parsed.pathname !== "/")) return false;
    const raw = localStorage.getItem(ATTEMPT_KEY);
    if (!raw) return false;
    const attempt = JSON.parse(raw) as { nonce: string; startedAt: number };
    return Date.now() - attempt.startedAt < 10 * 60 * 1000 && parsed.searchParams.get("attempt") === attempt.nonce;
  } catch { return false; }
}
export async function handleNativeAuthUrl(url: string): Promise<boolean> {
  if (!validNativeAuthReturn(url)) return false;
  try {
    const parsed = new URL(url);
    const params = new URLSearchParams(parsed.hash.slice(1));
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (!accessToken || !refreshToken) return false;
    const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    if (error) return false;
    localStorage.removeItem(ATTEMPT_KEY);
    await Browser.close().catch(() => {});
    return true;
  } catch { return false; }
}
export function subscribeNativeAppLifecycle(callbacks: {
  onAuthDeepLink?: () => void;
  onResume?: () => void;
  onConnectivityChange?: (connected: boolean) => void;
}): () => void {
  if (!isCapacitorNative()) return () => {};
  let disposed = false;
  const handles: PluginListenerHandle[] = [];
  const retain = (handle: PluginListenerHandle) => { if (disposed) void handle.remove(); else handles.push(handle); };
  const authReturn = async (url: string) => { if (await handleNativeAuthUrl(url)) callbacks.onAuthDeepLink?.(); };
  void App.addListener("appUrlOpen", ({ url }) => { void authReturn(url); }).then(retain).catch(() => {});
  void App.getLaunchUrl().then((result) => { if (result?.url) void authReturn(result.url); }).catch(() => {});
  void App.addListener("appStateChange", ({ isActive }) => { if (isActive) callbacks.onResume?.(); }).then(retain).catch(() => {});
  void Network.getStatus().then((s) => callbacks.onConnectivityChange?.(s.connected)).catch(() => {});
  void Network.addListener("networkStatusChange", (s) => callbacks.onConnectivityChange?.(s.connected)).then(retain).catch(() => {});
  return () => { disposed = true; handles.forEach((handle) => { void handle.remove(); }); };
}
export function subscribeNativeBackButton(onBack: () => boolean): () => void {
  if (!isCapacitorNative()) return () => {};
  let disposed = false;
  let handle: PluginListenerHandle | null = null;
  void App.addListener("backButton", ({ canGoBack }) => {
    if (onBack()) return;
    if (canGoBack) { window.history.back(); return; }
    void App.minimizeApp().catch(() => App.exitApp());
  }).then((listener) => { if (disposed) void listener.remove(); else handle = listener; }).catch(() => {});
  return () => { disposed = true; if (handle) void handle.remove(); };
}
