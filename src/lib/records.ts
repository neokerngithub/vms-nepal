import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type RecordRow = Database["public"]["Tables"]["records"]["Row"];
export type PropertyRecord = RecordRow & { creator_name: string; creator_verified: boolean };

import { mergePendingRecords } from "@/lib/offline-outbox";

export const recordsKey = ["records"] as const;

export function useRecords() {
  const qc = useQueryClient();
  return useQuery({
    queryKey: recordsKey,
    queryFn: async (): Promise<PropertyRecord[]> => {
      if (!navigator.onLine) return mergePendingRecords(qc.getQueryData<PropertyRecord[]>(recordsKey) ?? []);
      const { data, error } = await supabase.from("records").select("*").eq("status", "active").order("created_at", { ascending: false });
      if (error) throw error;
      const ids = [...new Set((data ?? []).map((r) => r.created_by))];
      const { data: dir } = ids.length
        ? await supabase.from("profile_directory").select("id, full_name, is_verified").in("id", ids)
        : { data: [] };
      const byId = new Map((dir ?? []).map((d) => [d.id, d]));
      return mergePendingRecords((data ?? []).map((r) => ({
        ...r,
        creator_name: byId.get(r.created_by)?.full_name || "Valuator",
        creator_verified: !!byId.get(r.created_by)?.is_verified,
      })));
    },
  });
}

export type RecordFilter = "total" | "mine" | "high" | "low";

/** Search by location/address/ward/district, then apply the segmented filter. */
export function filterRecords<T extends Pick<RecordRow, "locality" | "address" | "ward" | "district" | "municipality" | "created_by" | "market_rate" | "created_at">>(
  rows: T[], query: string, filter: RecordFilter, userId?: string,
): T[] {
  const q = query.trim().toLowerCase();
  let out = q
    ? rows.filter((r) => [r.locality, r.address, r.ward, r.district, r.municipality].some((f) => f.toLowerCase().includes(q)))
    : rows.slice();
  if (filter === "mine") out = out.filter((r) => r.created_by === userId);
  if (filter === "high") out.sort((a, b) => Number(b.market_rate) - Number(a.market_rate));
  if (filter === "low") out.sort((a, b) => Number(a.market_rate) - Number(b.market_rate));
  return out;
}

/** Accepts "26.4525, 87.2718" style coordinates. */
export function parseLatLng(s: string): { lat: number; lng: number } | null {
  const m = s.trim().match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export const REPORT_MIN = 10;
export const isValidReport = (d: string) => d.trim().length >= REPORT_MIN;

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
