import { useSyncExternalStore } from "react";
import type { PropertyRecord } from "@/lib/records";
import type { LocationFields } from "@/lib/map-location";
import type { LocationIssue } from "@/lib/geolocation";

type State = {
  form: null | { record?: PropertyRecord; coords?: { lat: number; lng: number }; location?: LocationFields };
  detailId: string | null;
  reportId: string | null;
  doc: null | { url: string; title: string };
  flyTo: null | { lat: number; lng: number; at: number };
  locationPrompt: null | { issue: LocationIssue; retry: () => void };
};
let state: State = { form: null, detailId: null, reportId: null, doc: null, flyTo: null, locationPrompt: null };
const subs = new Set<() => void>();

export const ui = {
  get: () => state,
  set(p: Partial<State>) { state = { ...state, ...p }; subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

export function useUI() {
  return useSyncExternalStore(ui.subscribe, ui.get, ui.get);
}
