import { describe, expect, it } from "vitest";
import { breakdown, formatBreakdown, parseCompound, sumRows, toSqFt, unitSqFt, valuate } from "@/lib/land";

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
  it("handles 4-kanwa and 16-kanwa addition, subtraction, carry, and dash auto-detect", () => {
    const add4 = sumRows([
      { sign: 1, kind: "unit", value: "0-1-10-3", unit: "kattha" },
      { sign: 1, kind: "terai", value: "0-0-10-2", unit: "kattha" },
    ], "standard");
    expect(formatBreakdown(add4, "terai", "standard")).toBe("0-2-1-1");

    const sub4 = sumRows([
      { sign: 1, kind: "terai", value: "0-1-10-2", unit: "kattha" },
      { sign: -1, kind: "terai", value: "0-0-12-3", unit: "kattha" },
    ], "standard");
    expect(formatBreakdown(sub4, "terai", "standard")).toBe("0-0-17-3");

    const sub16 = sumRows([
      { sign: 1, kind: "terai", value: "0-1-10-2", unit: "kattha" },
      { sign: -1, kind: "terai", value: "0-0-12-3", unit: "kattha" },
    ], "alternate");
    expect(formatBreakdown(sub16, "terai", "alternate")).toBe("0-0-17-15");

    const zero = sumRows([
      { sign: 1, kind: "unit", value: "1", unit: "dhur" },
      { sign: -1, kind: "unit", value: "16", unit: "kanwa" },
    ], "alternate");
    expect(zero).toBe(0);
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
