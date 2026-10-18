import { describe, expect, it } from "vitest";
import { locationPrefill, parseNepalAddress } from "@/lib/map-location";

describe("map location prefilling", () => {
  it("resolves district, municipality and ward from primary fields", () => {
    expect(parseNepalAddress({ county: "Sunsari", city: "Dharan", suburb: "Ward 5" })).toEqual({ district: "Sunsari", municipality: "Dharan", ward: "Ward 5" });
  });
  it("supports fallback administrative fields and ward 14", () => {
    expect(parseNepalAddress({ state_district: "Morang", municipality: "Biratnagar", neighbourhood: "14" })).toEqual({ district: "Morang", municipality: "Biratnagar", ward: "14" });
    expect(parseNepalAddress({ town: "Dharan", quarter: "Ward 14" }).ward).toBe("Ward 14");
  });
  it("prefers an explicit ward over a locality and leaves missing data blank", () => {
    expect(parseNepalAddress({ suburb: "Bhanu Chowk", neighbourhood: "Ward 5" }).ward).toBe("Ward 5");
    expect(parseNepalAddress()).toEqual({ district: "", municipality: "", ward: "" });
    expect(parseNepalAddress({ suburb: "Ganesh Chok" }).ward).toBe("");
  });
  it("prefills editable coordinates to exactly four decimals", () => {
    expect(locationPrefill({ lat: 26.452512, lng: 87.271812, district: "Sunsari", municipality: "Dharan", ward: "Ward 5" })).toEqual({ lat: "26.4525", lng: "87.2718", district: "Sunsari", municipality: "Dharan", ward: "Ward 5" });
  });
});