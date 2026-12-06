import type { QueryClient } from "@tanstack/react-query";
import { clearOutbox, mergePendingRecords } from "@/lib/offline-outbox";
import { cachedUser, forgetUser } from "@/lib/offline-identity";
import type { PropertyRecord } from "@/lib/records";

const ROOTS = new Set(["me", "records", "gov-rates"]);
const key = (id: string) => `vms-query-cache-v2:${id}`;
type Entry = { queryKey: readonly unknown[]; data: unknown; dataUpdatedAt: number };

export function clearOfflineCache() {
  if (typeof window === "undefined") return;
  const user = cachedUser();
  clearOutbox();
  if (user) localStorage.removeItem(key(user.id));
  localStorage.removeItem("vms-query-cache-v1");
  forgetUser();
}
export function hasCachedSession(): boolean { return cachedUser() !== null; }

export function hydrateOfflineCache(queryClient: QueryClient): void {
  const user = cachedUser();
  if (!user) return;
  try {
    const raw = localStorage.getItem(key(user.id));
    const entries = raw ? JSON.parse(raw) as Entry[] : [];
    if (Array.isArray(entries)) for (const entry of entries) {
      if (Array.isArray(entry.queryKey) && ROOTS.has(String(entry.queryKey[0])) && entry.data !== undefined && !queryClient.getQueryData(entry.queryKey)) {
        // Records are shown from cache instantly but always refetched on launch (updatedAt 0 = stale).
        const updatedAt = String(entry.queryKey[0]) === "records" ? 0 : entry.dataUpdatedAt;
        queryClient.setQueryData(entry.queryKey, entry.data, { updatedAt });
      }
    }
  } catch { /* Corrupt read cache must not prevent offline launch. */ }
  // The durable outbox is authoritative even if the app closed before its read-cache was saved.
  const cachedRows = queryClient.getQueryData<PropertyRecord[]>(["records"]);
  if (cachedRows) queryClient.setQueryData<PropertyRecord[]>(["records"], mergePendingRecords(cachedRows), { updatedAt: 0 });
}
export function persistOfflineCache(queryClient: QueryClient): void {
  const user = cachedUser();
  if (!user) return;
  const entries: Entry[] = queryClient.getQueryCache().getAll().filter((q) => ROOTS.has(String(q.queryKey[0])) && q.state.data !== undefined)
    .map((q) => ({ queryKey: q.queryKey, data: q.state.data, dataUpdatedAt: q.state.dataUpdatedAt }));
  localStorage.setItem(key(user.id), JSON.stringify(entries));
}
export function attachOfflineCache(queryClient: QueryClient): void {
  if (typeof window === "undefined") return;
  hydrateOfflineCache(queryClient);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const persist = () => { try { persistOfflineCache(queryClient); } catch { /* Outbox writes separately fail visibly if storage is full. */ } };
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || !ROOTS.has(String(event.query.queryKey[0]))) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(persist, 200);
  });
  window.addEventListener("pagehide", persist);
}
