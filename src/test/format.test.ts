import { describe, expect, it } from "vitest";
import { formatArea, formatRs } from "@/lib/format";

describe("formatting rules", () => {
  it("formats money with Indian grouping and two decimals", () => {
    expect(formatRs(1234567)).toBe("Rs. 12,34,567.00");
    expect(formatRs(999.5)).toBe("Rs. 999.50");
  });
  it("formats areas with 4 decimals", () => {
    expect(formatArea(2.5)).toBe("2.5000");
  });
});
