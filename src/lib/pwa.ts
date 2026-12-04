import { useEffect, useState } from "react";
import { Network } from "@capacitor/network";
import { isCapacitorNative } from "@/lib/native";

const PREVIEW_SUFFIXES = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const PREVIEW_LABEL_RE = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const DEV_PROJECT_RE = /^project--.+?-dev\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/;

export function isSwRefusedContext(): boolean {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return true;
  if (!import.meta.env.PROD) return true;
  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get("sw") === "off") return true;

  const host = window.location.hostname.toLowerCase();
  if (
    host === "lovableproject.com" ||
    host.endsWith(".lovableproject.com") ||
    host === "lovableproject-dev.com" ||
    host.endsWith(".lovableproject-dev.com") ||
    host === "beta.lovable.dev" ||
    host.endsWith(".beta.lovable.dev") ||
    DEV_PROJECT_RE.test(host)
  ) {
    return true;
  }

  const firstLabel = host.split(".")[0] ?? "";
  if (PREVIEW_SUFFIXES.some((s) => host.endsWith(s)) && PREVIEW_LABEL_RE.test(firstLabel)) {
    return true;
  }

  return false;
}

async function unregisterAppSw() {
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.allSettled(
      regs
        .filter((r) => {
          const url = r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || "";
          return url.endsWith("/sw.js");
        })
        .map((r) => r.unregister()),
    );
  } catch {
    // ignore cleanup failures
  }
}

export function registerOfflineServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (isSwRefusedContext()) {
    void unregisterAppSw();
    return;
  }
  navigator.serviceWorker
    .register("/sw.js", { scope: "/" })
    .then(async (registration) => {
      try {
        const cache = await caches.open(`workbox-runtime-${registration.scope}`);
        const path = window.location.pathname;
        const existing = await cache.match(path);
        if (!existing) await cache.add(path);
      } catch {
        // ignore caching failure
      }
    })
    .catch(() => {
      // ignore registration failure
    });
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    let removeNative: (() => void) | null = null;
    if (isCapacitorNative()) {
      void Network.getStatus()
        .then((s) => setOnline(s.connected))
        .catch(() => {});
      void Network.addListener("networkStatusChange", (s) => setOnline(s.connected))
        .then((handle) => {
          removeNative = () => void handle.remove();
        })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      removeNative?.();
    };
  }, []);
  return online;
}