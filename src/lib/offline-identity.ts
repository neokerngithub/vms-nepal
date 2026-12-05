import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const IDENTITY_KEY = "vms-offline-identity-v2";

/** Cached identity is for local display only. Remote access always goes through auth + RLS. */
export function cachedUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (!raw) return null;
    const user = JSON.parse(raw) as User;
    return typeof user.id === "string" ? user : null;
  } catch { return null; }
}

export function rememberUser(user: User): void {
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(user));
}

export function forgetUser(): void {
  if (typeof window !== "undefined") localStorage.removeItem(IDENTITY_KEY);
}

export async function bootUser(): Promise<User | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return cachedUser();
  const timeout = Symbol("timeout");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      supabase.auth.getSession().then(({ data, error }) => {
        if (error) throw error;
        return data.session?.user ?? null;
      }),
      new Promise<typeof timeout>((resolve) => { timer = setTimeout(() => resolve(timeout), 1200); }),
    ]);
    if (result === timeout) return cachedUser();
    if (result) rememberUser(result);
    else forgetUser();
    return result;
  } catch {
    return cachedUser();
  } finally {
    if (timer) clearTimeout(timer);
  }
}