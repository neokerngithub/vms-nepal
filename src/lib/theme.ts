import { syncNativeStatusBar } from "@/lib/native";

export type Theme = "dark" | "light";
const KEY = "vms-theme";

export function getTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  return localStorage.getItem(KEY) === "light" ? "light" : "dark";
}

export function applyTheme(t: Theme) {
  const el = document.documentElement;
  el.classList.toggle("dark", t === "dark");
  el.classList.toggle("light", t === "light");
  localStorage.setItem(KEY, t);
  void syncNativeStatusBar(t);
}
