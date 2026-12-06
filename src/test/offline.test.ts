import { describe, expect, it, beforeEach } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { attachOfflineCache, clearOfflineCache, persistOfflineCache } from "@/lib/offline-cache";
import { rememberUser } from "@/lib/offline-identity";
import {
  clearOutbox,
  enqueueRecord,
  getOutbox,
  mergePendingRecords,
  syncItem,
  type SyncTransport,
} from "@/lib/offline-outbox";
import type { PropertyRecord, RecordRow } from "@/lib/records";
import { isSwRefusedContext } from "@/lib/pwa";
import { classifyNativeLocationError } from "@/lib/geolocation";

const TEST_USER = { id: "user-1", email: "valuator@example.com" } as User;

function makeRecord(overrides: Partial<PropertyRecord> = {}): PropertyRecord {
  return {
    id: "rec-1",
    created_by: TEST_USER.id,
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
    status: "active",
    is_deleted: false,
    lat: 26.4525,
    lng: 87.2718,
    district: "Morang",
    municipality: "Biratnagar",
    ward: "5",
    locality: "Main Road",
    address: "",
    area_type: "Residential",
    cadastral_sheet: "",
    parcel_no: "",
    road_type: "Blacktopped",
    road_width_ft: 20,
    market_rate: 2500000,
    rate_unit: "kattha",
    remarks: "",
    creator_name: "Test Valuator",
    creator_verified: true,
    ...overrides,
  };
}

describe("offline cache & service worker guards", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearOutbox();
    rememberUser(TEST_USER);
  });

  it("hydrates user-scoped persisted records and clears them on sign-out", () => {
    const qc1 = new QueryClient();
    attachOfflineCache(qc1);
    const rec = makeRecord({ id: "r1", locality: "Biratnagar" });
    qc1.setQueryData(["records"], [rec]);
    persistOfflineCache(qc1);

    const qc2 = new QueryClient();
    attachOfflineCache(qc2);
    expect(qc2.getQueryData(["records"])).toEqual([rec]);

    clearOfflineCache();
    const qc3 = new QueryClient();
    attachOfflineCache(qc3);
    expect(qc3.getQueryData(["records"])).toBeUndefined();
  });

  it("coalesces offline create + edit into one create and merges into local records", () => {
    const rec = makeRecord({ id: "local-uuid-1", market_rate: 1800000 });
    enqueueRecord(rec, "create", null);
    enqueueRecord({ ...rec, market_rate: 2100000 }, "update", null);

    const queue = getOutbox();
    expect(queue).toHaveLength(1);
    expect(queue[0]?.op).toBe("create");
    expect(queue[0]?.record.market_rate).toBe(2100000);

    const merged = mergePendingRecords([]);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.market_rate).toBe(2100000);
  });

  it("rejects stale updates instead of overwriting newer remote changes", async () => {
    const local = makeRecord({ id: "rec-conflict", market_rate: 3000000 });
    enqueueRecord(local, "update", "2026-12-01T10:00:00.000Z");
    const item = getOutbox()[0];
    expect(item).toBeDefined();

    const remoteNewer: RecordRow = { ...local, market_rate: 3200000, updated_at: "2026-12-02T12:00:00.000Z" };
    const io: SyncTransport = {
      read: async () => remoteNewer,
      create: async () => remoteNewer,
      change: async () => remoteNewer,
    };

    await expect(syncItem(item!, io)).rejects.toThrow(/changed on another device/i);
  });

  it("classifies Capacitor v7 geolocation error codes", () => {
    expect(classifyNativeLocationError({ code: "OS-PLUG-GLOC-0003" })).toBe("denied");
    expect(classifyNativeLocationError({ code: "OS-PLUG-GLOC-0007" })).toBe("off");
  });

  it("refuses service worker registration in dev/test context", () => {
    expect(isSwRefusedContext()).toBe(true);
  });
});