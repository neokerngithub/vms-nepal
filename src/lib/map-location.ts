export type LocationFields = { district: string; municipality: string; ward: string };
export type InspectedLocation = LocationFields & { lat: number; lng: number };
type ReverseAddress = Partial<Record<"county" | "state_district" | "city" | "town" | "municipality" | "suburb" | "neighbourhood" | "quarter", string>>;

export function parseNepalAddress(address: ReverseAddress = {}): LocationFields {
  const candidates = [address.suburb, address.neighbourhood, address.quarter].filter((v): v is string => !!v?.trim());
  const ward = candidates.find((v) => /ward|वडा|^\d+$|^[०-९]+$/i.test(v)) ?? candidates[0] ?? "";
  return { district: address.county || address.state_district || "", municipality: address.city || address.town || address.municipality || "", ward };
}

export function locationPrefill(location: Partial<InspectedLocation>) {
  return { lat: location.lat?.toFixed(4) ?? "", lng: location.lng?.toFixed(4) ?? "", district: location.district ?? "", municipality: location.municipality ?? "", ward: location.ward ?? "" };
}

export async function reverseLocation(lat: number, lng: number, signal: AbortSignal): Promise<LocationFields> {
  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, { signal, headers: { "Accept-Language": "en" } });
  if (!response.ok) throw new Error("Address lookup is unavailable. You can enter the location manually.");
  const data = await response.json() as { address?: ReverseAddress; error?: string };
  if (data.error || !data.address) throw new Error("No address found here. You can enter the location manually.");
  return parseNepalAddress(data.address);
}