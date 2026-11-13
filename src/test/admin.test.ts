import { describe, expect, it } from "vitest";
import { canPermanentlyDelete, overviewMetrics, recentRecords, valuatorDirectory, type AdminOverview, type AdminProfile } from "@/lib/admin";
import type { RecordRow } from "@/lib/records";

const profile = (id: string, type: "NEC" | "DEAN", verified = true, valuator = true): AdminProfile => ({
  id, email: null, full_name: id, avatar_url: null, verification_type: type, registration_number: null, passout_year: null,
  verification_status: verified ? "verified" : "pending_approval", verification_submitted_at: null, verified_at: null,
  created_at: "2026-10-01", updated_at: "2026-10-01", is_valuator: valuator,
});
const record = (id: string, deleted = false): RecordRow => ({
  id, is_deleted: deleted, status: deleted ? "deleted" : "active", created_by: "owner", lat: 26, lng: 87, district: "", municipality: "", ward: "", locality: "", address: "", area_type: "", cadastral_sheet: "", parcel_no: "", road_type: "", road_width_ft: null,
  market_rate: 100, rate_unit: "aana", remarks: "", created_at: "2026-10-01", updated_at: `2026-10-${id.padStart(2, "0")}`,
});
describe("admin oversight", () => {
  it("keeps active and recycle-bin totals separate", () => {
    const data: AdminOverview = { records: [record("1"), record("2", true)], profiles: [], rates: [], reports: [] };
    expect(overviewMetrics(data)).toMatchObject({ active: 1, deleted: 1 });
  });
  it("counts NEC and DEAN verified valuators equally and excludes pending applicants", () => {
    const profiles = [profile("n", "NEC"), profile("d", "DEAN"), profile("pending", "NEC", false, false)];
    expect(valuatorDirectory(profiles, "all")).toHaveLength(2);
    expect(valuatorDirectory(profiles, "NEC").map((p) => p.id)).toEqual(["n"]);
    expect(valuatorDirectory(profiles, "DEAN").map((p) => p.id)).toEqual(["d"]);
    expect(overviewMetrics({ records: [], profiles, reports: [], rates: [] })).toMatchObject({ nec: 1, dean: 1, pendingUsers: 1 });
  });
  it("returns exactly five most recently updated records", () => {
    const rows = Array.from({ length: 7 }, (_, i) => record(String(i + 1)));
    expect(recentRecords(rows).map((r) => r.id)).toEqual(["7", "6", "5", "4", "3"]);
    expect(rows[0]?.id).toBe("1");
  });
  it("allows permanent deletion only for records already in the recycle bin", () => {
    expect(canPermanentlyDelete(record("1"))).toBe(false);
    expect(canPermanentlyDelete(record("2", true))).toBe(true);
    expect(canPermanentlyDelete({ is_deleted: true, status: "active" })).toBe(false);
  });
});