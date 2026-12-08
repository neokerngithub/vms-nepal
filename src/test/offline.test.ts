import { describe, expect, it, beforeEach } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { attachOfflineCache, clearOfflineCache } from "@/lib/offline-cache";
import { isSwRefusedContext } from "@/lib/pwa";

describe("offline cache & service worker guards", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("hydrates persisted records and clears them on sign-out", async () => {
    const qc1 = new QueryClient();
    attachOfflineCache(qc1);
    qc1.setQueryData(["records"], [{ id: "r1", locality: "Biratnagar" }]);
    // wait for debounced save
    await new Promise((r) => setTimeout(r, 450));

    const qc2 = new QueryClient();
    attachOfflineCache(qc2);
    expect(qc2.getQueryData(["records"])).toEqual([{ id: "r1", locality: "Biratnagar" }]);

    clearOfflineCache();
    const qc3 = new QueryClient();
    attachOfflineCache(qc3);
    expect(qc3.getQueryData(["records"])).toBeUndefined();
  });

  it("refuses service worker registration in dev/test context", () => {
    expect(isSwRefusedContext()).toBe(true);
  });
});