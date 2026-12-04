import type { QueryClient } from "@tanstack/react-query";
import { clearOutbox } from "@/lib/offline-outbox";

const STORAGE_KEY = "vms-query-cache-v1";
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const PERSISTED_ROOT_KEYS = new Set(["me", "records", "gov-rates"]);

type CachedEntry = {
  queryKey: readonly unknown[];
  data: unknown;
  dataUpdatedAt: number;
};

type CachePayload = {
  savedAt: number;
  entries: CachedEntry[];
};

export function clearOfflineCache() {
  if (typeof window === "undefined") return;
  clearOutbox();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage quota / privacy errors
  }
}

/** True when a prior signed-in session or cached profile exists locally for offline boot. */
export function hasCachedSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachePayload;
      if (
        parsed &&
        typeof parsed.savedAt === "number" &&
        Date.now() - parsed.savedAt < MAX_AGE_MS &&
        Array.isArray(parsed.entries)
      ) {
        const me = parsed.entries.find((e) => Array.isArray(e.queryKey) && e.queryKey[0] === "me" && e.data);
        if (me) return true;
      }
    }
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("sb-") && key.endsWith("-auth-token")) {
        const val = window.localStorage.getItem(key);
        if (val && val.includes("access_token")) return true;
      }
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

export function attachOfflineCache(queryClient: QueryClient) {
  if (typeof window === "undefined") return;

  // 1. Hydrate persisted queries synchronously on boot for instant first paint
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachePayload;
      if (parsed && typeof parsed.savedAt === "number" && Date.now() - parsed.savedAt < MAX_AGE_MS && Array.isArray(parsed.entries)) {
        for (const entry of parsed.entries) {
          if (Array.isArray(entry.queryKey) && entry.data !== undefined) {
            queryClient.setQueryData(entry.queryKey, entry.data, { updatedAt: entry.dataUpdatedAt });
          }
        }
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    }
  } catch {
    // ignore corrupt cache
  }

  // 2. Debounced persistence whenever key queries succeed
  let timer: ReturnType<typeof setTimeout> | null = null;
  const persist = () => {
    try {
      const entries: CachedEntry[] = [];
      for (const q of queryClient.getQueryCache().getAll()) {
        const root = q.queryKey[0];
        if (typeof root === "string" && PERSISTED_ROOT_KEYS.has(root) && q.state.status === "success" && q.state.data !== undefined) {
          entries.push({ queryKey: q.queryKey, data: q.state.data, dataUpdatedAt: q.state.dataUpdatedAt });
        }
      }
      const payload: CachePayload = { savedAt: Date.now(), entries };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  };

  queryClient.getQueryCache().subscribe((event) => {
    const root = event.query.queryKey[0];
    if (typeof root !== "string" || !PERSISTED_ROOT_KEYS.has(root)) return;
    if (event.type !== "updated" || event.query.state.status !== "success") return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(persist, 400);
  });
}