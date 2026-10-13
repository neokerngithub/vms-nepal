import { useEffect, useState } from "react";

// Temporary local session until real sign-in is connected.
export type Session = { name: string; email: string; verified: boolean; isAdmin: boolean };
const KEY = "vms-session";

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}
export function setSession(s: Session | null) {
  if (s) localStorage.setItem(KEY, JSON.stringify(s));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("vms-session"));
}
export function useSession() {
  const [s, setS] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const u = () => setS(getSession());
    u();
    setReady(true);
    window.addEventListener("vms-session", u);
    return () => window.removeEventListener("vms-session", u);
  }, []);
  return { session: s, ready };
}
