import { describe, expect, it } from "vitest";
import { filterRecords, isValidReport, parseLatLng } from "@/lib/records";

const base = { locality: "", address: "", ward: "", district: "", municipality: "", created_at: "" };
const rows = [
  { ...base, district: "Sunsari", created_by: "a", market_rate: 500 },
  { ...base, district: "Kaski", created_by: "b", market_rate: 900 },
  { ...base, ward: "5", district: "Sunsari", created_by: "b", market_rate: 100 },
];

describe("records list", () => {
  it("searches by district", () => expect(filterRecords(rows, "sunsari", "total")).toHaveLength(2));
  it("My Records shows only the user's records", () => expect(filterRecords(rows, "", "mine", "b")).toHaveLength(2));
  it("High to Low sorts by market rate", () => expect(filterRecords(rows, "", "high").map((r) => r.market_rate)).toEqual([900, 500, 100]));
  it("Low to High sorts by market rate", () => expect(filterRecords(rows, "", "low").map((r) => r.market_rate)).toEqual([100, 500, 900]));
});

describe("map search", () => {
  it("parses Lat, Lng", () => expect(parseLatLng("26.4525, 87.2718")).toEqual({ lat: 26.4525, lng: 87.2718 }));
  it("rejects text", () => expect(parseLatLng("Dharan")).toBeNull());
});

describe("reports", () => {
  it("need at least 10 characters", () => {
    expect(isValidReport("too short")).toBe(false);
    expect(isValidReport("Rate is far too high")).toBe(true);
  });
});
