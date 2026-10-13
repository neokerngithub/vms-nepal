import { describe, expect, it } from "vitest";
import { breakdown, parseCompound, sumRows, toSqFt, unitSqFt, valuate } from "@/lib/land";

describe("Nepalese land units", () => {
  it("Terai standard: 1 Kanwa = 45.5625 sq ft", () => expect(unitSqFt("kanwa", "standard")).toBe(45.5625));
  it("Terai alternate: 1 Kanwa = 11.390625 sq ft", () => expect(unitSqFt("kanwa", "alternate")).toBe(11.390625));
  it("1 Bigha = 72,900 sq ft", () => expect(toSqFt(1, "bigha")).toBe(72900));
  it("1 Ropani = 5,476 sq ft = 508.737 sq m", () => {
    expect(toSqFt(1, "ropani")).toBe(5476);
    expect((5476 * 0.09290304).toFixed(3)).toBe("508.737");
  });
  it("1 Daam = 21.390625 sq ft", () => expect(unitSqFt("daam")).toBe(21.390625));
  it("parses R-A-P-D", () => expect(parseCompound("1-2-3-1", "hilly")).toBe(5476 + 684.5 + 256.6875 + 21.390625));
  it("breaks down into B-K-D-K", () => expect(breakdown(72900 + 3645 + 182.25, "terai")).toEqual([1, 1, 1, 0]));
  it("adds and subtracts mixed rows", () => {
    const total = sumRows([
      { sign: 1, kind: "unit", value: "1", unit: "ropani" },
      { sign: -1, kind: "hilly", value: "0-4", unit: "sqft" },
    ]);
    expect(total.toFixed(4)).toBe("4107.0000");
  });
});

describe("valuation formulas", () => {
  it("computes FMV and distress value with default 85%", () => {
    const r = valuate({ area: 1, areaUnit: "aana", govRate: 1000000, govUnit: "aana", marketRate: 2000000, marketUnit: "aana", govShare: 40, distressPct: 85 });
    expect(r.government).toBe(1000000);
    expect(r.commercial).toBe(2000000);
    expect(r.fmv).toBe(1600000);
    expect(r.distress).toBe(1360000);
  });
});
