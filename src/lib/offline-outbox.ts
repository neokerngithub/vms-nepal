import { useSyncExternalStore } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PropertyRecord } from "@/lib/records";

const OUTBOX_KEY = "vms-offline-outbox-v1";

export type RecordMutationPayload = {
  lat: number;
  lng: number;
  district: string;
  municipality: string;
  ward: string;
  locality: string;
  address: string;
  area_type: string;
  cadastral_sheet: string;
  parcel_no: string;
  road_type: string;
  road_width_ft: number | null;
  market_rate: number;
  rate_unit: string;
  remarks: string;
};

export type OutboxItem =
  | { id: string; op: "create"; tempId: string; payload: RecordMutationPayload; updatedAt: number }
  | { id: string; op: "update"; recordId: string; payload: RecordMutationPayload; updatedAt: number }
  | { id: string; op: "delete"; recordId: string; updatedAt: number };

let cache: OutboxItem[] | null = null;
const listeners = new Set<() => void>();
let flushing = false;

function readStorage(): OutboxItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OutboxItem[]) : [];
  } catch {
    return [];
  }
}

function writeStorage(items: OutboxItem[]) {
  cache = items;
  if (typeof window !== "undefined") {
    try {
      if (items.length === 0) window.localStorage.removeItem(OUTBOX_KEY);
      else window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota failures
    }
  }
  listeners.forEach((fn) => fn());
}

export function getOutbox(): OutboxItem[] {
  if (cache === null) cache = readStorage();
  return cache;
}

export function subscribeOutbox(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

const EMPTY_OUTBOX: OutboxItem[] = [];

export function useOutbox(): OutboxItem[] {
  return useSyncExternalStore(subscribeOutbox, getOutbox, () => EMPTY_OUTBOX);
}

export function clearOutbox() {
  writeStorage([]);
}

export function isTempRecordId(id: string): boolean {
  return id.startsWith("temp-");
}

export function getPendingRecordIds(items = getOutbox()): Set<string> {
  const ids = new Set<string>();
  for (const item of items) {
    if (item.op === "create") ids.add(item.tempId);
    else ids.add(item.recordId);
  }
  return ids;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function enqueueOutbox(
  entry:
    | { op: "create"; tempId: string; payload: RecordMutationPayload }
    | { op: "update"; recordId: string; payload: RecordMutationPayload }
    | { op: "delete"; recordId: string },
): OutboxItem[] {
  const now = Date.now();
  const prev = getOutbox().slice();

  if (entry.op === "create") {
    prev.push({ id: uid("ob"), op: "create", tempId: entry.tempId, payload: entry.payload, updatedAt: now });
    writeStorage(prev);
    return prev;
  }

  if (entry.op === "update") {
    if (isTempRecordId(entry.recordId)) {
      const idx = prev.findIndex((x) => x.op === "create" && x.tempId === entry.recordId);
      if (idx >= 0) {
        const existing = prev[idx];
        if (existing && existing.op === "create") {
          prev[idx] = { ...existing, payload: entry.payload, updatedAt: now };
          writeStorage(prev);
          return prev;
        }
      }
    }
    const next = prev.filter((x) => !(x.op === "update" && x.recordId === entry.recordId));
    next.push({ id: uid("ob"), op: "update", recordId: entry.recordId, payload: entry.payload, updatedAt: now });
    writeStorage(next);
    return next;
  }

  // op === "delete"
  if (isTempRecordId(entry.recordId)) {
    const next = prev.filter((x) => !(x.op === "create" && x.tempId === entry.recordId));
    writeStorage(next);
    return next;
  }
  const next = prev.filter((x) => !(x.op !== "create" && x.recordId === entry.recordId));
  next.push({ id: uid("ob"), op: "delete", recordId: entry.recordId, updatedAt: now });
  writeStorage(next);
  return next;
}

export function isNetworkFailure(error: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = String((error as { message?: string } | null)?.message ?? error ?? "").toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("network request failed") ||
    msg.includes("load failed") ||
    msg.includes("fetch")
  );
}

export async function flushOutbox(queryClient: QueryClient): Promise<number> {
  if (flushing) return 0;
  if (typeof navigator !== "undefined" && !navigator.onLine) return 0;
  const queue = getOutbox().slice().sort((a, b) => a.updatedAt - b.updatedAt);
  if (queue.length === 0) return 0;

  flushing = true;
  let synced = 0;
  try {
    for (const item of queue) {
      if (typeof navigator !== "undefined" && !navigator.onLine) break;
      if (item.op === "create") {
        const { data, error } = await supabase.from("records").insert(item.payload).select("*").single();
        if (error) {
          if (isNetworkFailure(error)) break;
          continue;
        }
        writeStorage(getOutbox().filter((x) => x.id !== item.id));
        if (data) {
          queryClient.setQueryData<PropertyRecord[]>(["records"], (curr = []) =>
            curr.map((r) => (r.id === item.tempId ? { ...r, ...data, id: data.id } : r)),
          );
        }
        synced += 1;
      } else if (item.op === "update") {
        const { error } = await supabase.from("records").update(item.payload).eq("id", item.recordId);
        if (error) {
          if (isNetworkFailure(error)) break;
          continue;
        }
        writeStorage(getOutbox().filter((x) => x.id !== item.id));
        synced += 1;
      } else {
        const { error } = await supabase.from("records").update({ status: "deleted" }).eq("id", item.recordId);
        if (error) {
          if (isNetworkFailure(error)) break;
          continue;
        }
        writeStorage(getOutbox().filter((x) => x.id !== item.id));
        synced += 1;
      }
    }
    if (synced > 0) {
      void queryClient.invalidateQueries({ queryKey: ["records"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    }
  } finally {
    flushing = false;
  }
  return synced;
}