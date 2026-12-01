import { describe, expect, it } from "vitest";
import { can, canContributeRates } from "@/lib/auth";

describe("role-based access", () => {
  it("guests are read-only", () => {
    expect(can(["guest"], "read")).toBe(true);
    expect(can(["guest"], "create_record")).toBe(false);
  });
  it("valuators can create records but not moderate", () => {
    expect(can(["valuator"], "create_record")).toBe(true);
    expect(can(["valuator"], "moderate")).toBe(false);
  });
  it("admins can moderate", () => {
    expect(can(["admin"], "moderate")).toBe(true);
  });
  it("only verified valuators and admins can contribute government rates", () => {
    expect(canContributeRates(["guest"], "unverified")).toBe(false);
    expect(canContributeRates(["valuator"], "pending_approval")).toBe(false);
    expect(canContributeRates(["valuator"], "verified")).toBe(true);
    expect(canContributeRates(["admin"], "unverified")).toBe(true);
  });
});
