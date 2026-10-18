export type LocationFields = { district: string; municipality: string; ward: string };
export type InspectedLocation = LocationFields & { lat: number; lng: number };
type ReverseAddress = Partial<Record<"county" | "state_district" | "city" | "town" | "municipality" | "suburb" | "neighbourhood" | "quarter" | "city_district" | "district" | "village", string>>;

const WARD_VALUE = /ward|वडा|^\d+$|^[०-९]+$/i;
const WARD_TEXT = /(?:ward\s*[-–#]?\s*(\d+|[०-९]+))|([A-Za-z][\w'.]*\s*[-–]\s*(\d+|[०-९]+))|(?:^|[,\s])(?:[A-Za-z][\w'.]*\s+)(\d{1,2})(?=[,\s]|$)/i;

export function wardFromDisplayName(displayName = ""): string {
  const m = displayName.match(WARD_TEXT);
  if (!m) return "";
  const num = m[1] ?? m[3] ?? m[4];
  return num ? `Ward ${num}` : "";
}

export function parseNepalAddress(address: ReverseAddress = {}, displayName = ""): LocationFields {
  const candidates = [address.suburb, address.neighbourhood, address.quarter, address.city_district, address.district, address.village].filter((v): v is string => !!v?.trim());
  const ward = candidates.find((v) => WARD_VALUE.test(v)) ?? wardFromDisplayName(displayName);
  return { district: address.county || address.state_district || "", municipality: address.city || address.town || address.municipality || "", ward };
}

export function locationPrefill(location: Partial<InspectedLocation>) {
  return { lat: location.lat?.toFixed(4) ?? "", lng: location.lng?.toFixed(4) ?? "", district: location.district ?? "", municipality: location.municipality ?? "", ward: location.ward ?? "" };
}

export async function reverseLocation(lat: number, lng: number, signal: AbortSignal): Promise<LocationFields> {
  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, { signal, headers: { "Accept-Language": "en" } });
  if (!response.ok) throw new Error("Address lookup is unavailable. You can enter the location manually.");
  const data = await response.json() as { address?: ReverseAddress; display_name?: string; error?: string };
  if (data.error || !data.address) throw new Error("No address found here. You can enter the location manually.");
  return parseNepalAddress(data.address, data.display_name);
}
