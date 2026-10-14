import { useSyncExternalStore } from "react";
import type { PropertyRecord } from "@/lib/records";

type State = {
  form: null | { record?: PropertyRecord; coords?: { lat: number; lng: number } };
  detailId: string | null;
  reportId: string | null;
  flyTo: null | { lat: number; lng: number; at: number };
};
let state: State = { form: null, detailId: null, reportId: null, flyTo: null };
const subs = new Set<() => void>();

export const ui = {
  get: () => state,
  set(p: Partial<State>) { state = { ...state, ...p }; subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

export function useUI() {
  return useSyncExternalStore(ui.subscribe, ui.get, ui.get);
}
