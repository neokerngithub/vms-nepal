import { describe, expect, it } from "vitest";
import { DEFAULT_FISCAL_YEAR, FISCAL_YEARS, isDuplicateRate } from "@/lib/rates";

describe("government rates", () => {
  it("fiscal years run 2089/90 down to 2080/81, default 2083/84", () => {
    expect(FISCAL_YEARS[0]).toBe("2089/90");
    expect(FISCAL_YEARS[FISCAL_YEARS.length - 1]).toBe("2080/81");
    expect(FISCAL_YEARS).toHaveLength(10);
    expect(DEFAULT_FISCAL_YEAR).toBe("2083/84");
  });
  it("blocks duplicate fiscal year + district office", () => {
    const rows = [{ fiscal_year: "2083/84", district_office: "Kathmandu", approval_status: "pending_approval" }];
    expect(isDuplicateRate(rows, "2083/84", " kathmandu ")).toBe(true);
    expect(isDuplicateRate(rows, "2082/83", "Kathmandu")).toBe(false);
  });
  it("rejected rates don't block resubmission", () => {
    const rows = [{ fiscal_year: "2083/84", district_office: "Kathmandu", approval_status: "rejected" }];
    expect(isDuplicateRate(rows, "2083/84", "Kathmandu")).toBe(false);
  });
});
