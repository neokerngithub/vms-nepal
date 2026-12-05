import { useSyncExternalStore } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cachedUser } from "@/lib/offline-identity";
import type { PropertyRecord, RecordRow } from "@/lib/records";

export type RecordMutationPayload = Pick<RecordRow, "lat" | "lng" | "district" | "municipality" | "ward" | "locality" | "address" | "area_type" | "cadastral_sheet" | "parcel_no" | "road_type" | "road_width_ft" | "market_rate" | "rate_unit" | "remarks">;
export type OutboxItem = {
  revision: string;
  ownerId: string;
  record: PropertyRecord;
  op: "create" | "update" | "delete";
  baseUpdatedAt: string | null;
  queuedAt: number;
  error: string | null;
};
const EMPTY: OutboxItem[] = [];
let cached: OutboxItem[] = EMPTY;
let cachedRaw: string | null = null;
let cachedOwner: string | null = null;
const listeners = new Set<() => void>();
let flushing = false;
const key = (ownerId: string) => `vms-outbox-v2:${ownerId}`;

export function getOutbox(): OutboxItem[] {
  const ownerId = cachedUser()?.id ?? null;
  if (!ownerId || typeof window === "undefined") return EMPTY;
  const raw = localStorage.getItem(key(ownerId));
  if (cachedRaw === raw && cachedOwner === ownerId) return cached;
  cachedOwner = ownerId;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cached = Array.isArray(parsed) ? (parsed as OutboxItem[]).filter((item) => item.ownerId === ownerId && item.record?.id) : EMPTY;
  } catch { cached = EMPTY; }
  return cached;
}

function write(items: OutboxItem[], ownerId: string): void {
  // Never silently succeed when storage is unavailable: the form remains open instead.
  localStorage.setItem(key(ownerId), JSON.stringify(items));
  cachedRaw = null;
  listeners.forEach((fn) => fn());
}
export function subscribeOutbox(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export function useOutbox(): OutboxItem[] {
  return useSyncExternalStore(subscribeOutbox, getOutbox, () => EMPTY);
}
export function clearOutbox(): void {
  const ownerId = cachedUser()?.id;
  if (ownerId) localStorage.removeItem(key(ownerId));
  cachedRaw = null;
  cachedOwner = null;
  cached = EMPTY;
  listeners.forEach((fn) => fn());
}
export function getPendingRecordIds(items = getOutbox()): Set<string> {
  return new Set(items.map((item) => item.record.id));
}
export function enqueueRecord(record: PropertyRecord, op: OutboxItem["op"], baseUpdatedAt: string | null): void {
  const ownerId = cachedUser()?.id;
  if (!ownerId) throw new Error("Sign in online once before saving offline records.");
  const prev = getOutbox();
  const existing = prev.find((item) => item.record.id === record.id);
  const item: OutboxItem = {
    revision: crypto.randomUUID(), ownerId, record, op: existing?.op === "create" && op === "update" ? "create" : op,
    baseUpdatedAt: existing ? existing.baseUpdatedAt : baseUpdatedAt,
    queuedAt: Date.now(), error: null,
  };
  write([...prev.filter((entry) => entry.record.id !== record.id), item], ownerId);
}
export function mergePendingRecords(remote: PropertyRecord[], items = getOutbox()): PropertyRecord[] {
  const byId = new Map(remote.map((record) => [record.id, record]));
  for (const item of items) {
    if (item.op === "delete") byId.delete(item.record.id);
    else byId.set(item.record.id, item.record);
  }
  return [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}
export function mutationPayload(record: RecordRow): RecordMutationPayload {
  return {
    lat: record.lat, lng: record.lng, district: record.district, municipality: record.municipality,
    ward: record.ward, locality: record.locality, address: record.address, area_type: record.area_type,
    cadastral_sheet: record.cadastral_sheet, parcel_no: record.parcel_no, road_type: record.road_type,
    road_width_ft: record.road_width_ft, market_rate: record.market_rate, rate_unit: record.rate_unit, remarks: record.remarks,
  };
}
export function sameRecordValues(a: RecordRow, b: RecordRow): boolean {
  const payload = mutationPayload(a);
  return Object.keys(payload).every((field) => {
    const k = field as keyof RecordMutationPayload;
    return payload[k] === b[k];
  });
}
export function isNetworkFailure(error: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = String((error as { message?: string } | null)?.message ?? error ?? "").toLowerCase();
  return /failed to fetch|networkerror|network request failed|load failed|timeout|timed out|abort/.test(msg);
}

export type SyncTransport = {
  read(id: string): Promise<RecordRow | null>;
  create(record: PropertyRecord): Promise<RecordRow>;
  change(id: string, baseUpdatedAt: string, changes: Partial<RecordRow>): Promise<RecordRow | null>;
};
const transport: SyncTransport = {
  async read(id) {
    const { data, error } = await supabase.from("records").select("*").eq("id", id).abortSignal(AbortSignal.timeout(12000)).maybeSingle();
    if (error) throw error;
    return data;
  },
  async create(record) {
    const { data, error } = await supabase.from("records").insert({ ...mutationPayload(record), id: record.id, created_by: record.created_by }).select("*").abortSignal(AbortSignal.timeout(12000)).single();
    if (error) throw error;
    return data;
  },
  async change(id, baseUpdatedAt, changes) {
    const { data, error } = await supabase.from("records").update(changes).eq("id", id).eq("updated_at", baseUpdatedAt).select("*").abortSignal(AbortSignal.timeout(12000)).maybeSingle();
    if (error) throw error;
    return data;
  },
};

/** Stable UUIDs make retries idempotent; database timestamps provide compare-and-swap protection. */
export async function syncItem(item: OutboxItem, io: SyncTransport = transport): Promise<RecordRow | null> {
  const remote = await io.read(item.record.id);
  if (item.op === "create") {
    if (!remote) return io.create(item.record);
    if (remote.created_by === item.ownerId && sameRecordValues(remote, item.record) && remote.status === "active") return remote;
    throw new Error("This record changed on another device. Review before syncing.");
  }
  if (!remote) {
    if (item.op === "delete" && item.baseUpdatedAt === null) return null;
    throw new Error("Record is missing or no longer accessible. Your local changes are kept.");
  }
  if (item.op === "delete" && remote.status === "deleted") return remote;
  if (item.op === "update" && sameRecordValues(remote, item.record) && remote.status === "active") return remote;
  if (remote.updated_at !== item.baseUpdatedAt) throw new Error("This record changed on another device. Review before syncing.");
  const result = await io.change(item.record.id, remote.updated_at, item.op === "delete" ? { status: "deleted" } : mutationPayload(item.record));
  if (!result) throw new Error("Record changed or access was denied. Your local changes are kept.");
  return result;
}

export async function flushOutbox(queryClient: QueryClient): Promise<number> {
  if (flushing || typeof navigator === "undefined" || !navigator.onLine || getOutbox().length === 0) return 0;
  flushing = true;
  let synced = 0;
  const ownerId = cachedUser()?.id;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !ownerId || data.session?.user.id !== ownerId) return 0;
    for (const item of getOutbox().slice().sort((a, b) => a.queuedAt - b.queuedAt)) {
      if (!navigator.onLine || cachedUser()?.id !== ownerId) break;
      // Conflicts require explicit review; connectivity events must not overwrite newer remote data.
      if (item.error) continue;
      try {
        const remote = await syncItem(item);
        if (cachedUser()?.id !== ownerId) break;
        const current = getOutbox().find((entry) => entry.record.id === item.record.id);
        const others = getOutbox().filter((entry) => entry.record.id !== item.record.id);
        if (current && current.revision !== item.revision && remote) {
          // A second local edit was saved while the first network operation was in flight.
          write([...others, { ...current, op: current.op === "delete" ? "delete" : "update", baseUpdatedAt: remote.updated_at }], ownerId);
        } else if (current?.revision === item.revision) {
          write(others, ownerId);
          if (remote) queryClient.setQueryData<PropertyRecord[]>(["records"], (rows = []) => rows.map((r) => r.id === remote.id ? { ...r, ...remote } : r));
          synced += 1;
        }
      } catch (failure) {
        if (isNetworkFailure(failure)) break;
        const message = failure instanceof Error ? failure.message : String((failure as { message?: string })?.message ?? "Sync was rejected. Your local changes are kept.");
        write(getOutbox().map((entry) => entry.revision === item.revision ? { ...entry, error: message } : entry), ownerId);
      }
    }
    if (synced > 0 && cachedUser()?.id === ownerId) {
      void queryClient.invalidateQueries({ queryKey: ["records"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    }
  } finally { flushing = false; }
  return synced;
}

export function retryRecordSync(id: string): void {
  const ownerId = cachedUser()?.id;
  if (ownerId) write(getOutbox().map((item) => item.record.id === id ? { ...item, error: null } : item), ownerId);
}
export function discardLocalChange(id: string): void {
  const ownerId = cachedUser()?.id;
  if (ownerId) write(getOutbox().filter((item) => item.record.id !== id), ownerId);
}
