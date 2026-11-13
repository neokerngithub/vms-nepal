import { describe, expect, it } from "vitest";
import { locationPrefill, parseNepalAddress, wardFromDisplayName } from "@/lib/map-location";

describe("map location prefilling", () => {
  it("resolves district, municipality and ward from primary fields", () => {
    expect(parseNepalAddress({ county: "Sunsari", city: "Dharan", suburb: "Ward 5" })).toEqual({ district: "Sunsari", municipality: "Dharan", ward: "Ward 5" });
  });
  it("supports fallback administrative fields and ward 14", () => {
    expect(parseNepalAddress({ state_district: "Morang", municipality: "Biratnagar", neighbourhood: "14" })).toEqual({ district: "Morang", municipality: "Biratnagar", ward: "14" });
    expect(parseNepalAddress({ town: "Dharan", quarter: "Ward 14" }).ward).toBe("Ward 14");
  });
  it("checks city_district, district and village fields for ward values", () => {
    expect(parseNepalAddress({ city_district: "Ward 7" }).ward).toBe("Ward 7");
    expect(parseNepalAddress({ district: "9" }).ward).toBe("9");
    expect(parseNepalAddress({ village: "Ward 3" }).ward).toBe("Ward 3");
  });
  it("extracts ward numbers from the display name", () => {
    expect(wardFromDisplayName("Ward 14, Biratnagar, Morang, Nepal")).toBe("Ward 14");
    expect(wardFromDisplayName("Ward-5, Dharan, Sunsari")).toBe("Ward 5");
    expect(wardFromDisplayName("Biratnagar-14, Morang, Nepal")).toBe("Ward 14");
    expect(wardFromDisplayName("Biratnagar 14, Morang, Nepal")).toBe("Ward 14");
    expect(wardFromDisplayName("Ganesh Chok, Dharan, Sunsari")).toBe("");
  });
  it("uses the display name ward when address fields lack one", () => {
    expect(parseNepalAddress({ county: "Morang", city: "Biratnagar", suburb: "Bhanu Chowk" }, "Biratnagar-14, Morang, Nepal")).toEqual({ district: "Morang", municipality: "Biratnagar", ward: "Ward 14" });
  });
  it("prefers an explicit ward over a locality and leaves missing data blank", () => {
    expect(parseNepalAddress({ suburb: "Bhanu Chowk", neighbourhood: "Ward 5" }).ward).toBe("Ward 5");
    expect(parseNepalAddress()).toEqual({ district: "", municipality: "", ward: "" });
    expect(parseNepalAddress({ suburb: "Ganesh Chok" }).ward).toBe("");
  });
  it("prefills editable coordinates to exactly six decimals", () => {
    expect(locationPrefill({ lat: 26.452512, lng: 87.271812, district: "Sunsari", municipality: "Dharan", ward: "Ward 5" })).toEqual({ lat: "26.452512", lng: "87.271812", district: "Sunsari", municipality: "Dharan", ward: "Ward 5" });
  });
});