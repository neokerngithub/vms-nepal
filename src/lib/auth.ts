import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type AppRole = Database["public"]["Enums"]["app_role"];

import { bootUser } from "@/lib/offline-identity";

export const meQueryKey = ["me"] as const;

export function useMe() {
  const qc = useQueryClient();
  return useQuery({
    queryKey: meQueryKey,
    queryFn: async () => {
      const user = await bootUser();
      if (!user) return null;
      if (!navigator.onLine) return qc.getQueryData<Me>(meQueryKey) ?? { user, profile: null, roles: [], isAdmin: false, isValuator: false };
      const [{ data: profile, error: profileError }, { data: roles, error: rolesError }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
      if (profileError || rolesError) throw profileError || rolesError;
      const r = (roles ?? []).map((x) => x.role);
      return {
        user,
        profile,
        roles: r,
        isAdmin: r.includes("admin"),
        isValuator: r.includes("valuator") || r.includes("admin"),
      };
    },
  });
}

/** Role capabilities per spec: guest = read-only, valuator = own records, admin = everything. */
export function can(roles: AppRole[], action: "read" | "create_record" | "moderate") {
  if (action === "read") return true;
  if (action === "create_record") return roles.includes("valuator") || roles.includes("admin");
  return roles.includes("admin");
}

/** Only verified valuators and administrators can contribute government rates. */
export function canContributeRates(roles: AppRole[], verificationStatus?: string | null) {
  return roles.includes("admin") || (roles.includes("valuator") && verificationStatus === "verified");
}

export type Me = { user: import("@supabase/supabase-js").User; profile: Profile | null; roles: AppRole[]; isAdmin: boolean; isValuator: boolean };
