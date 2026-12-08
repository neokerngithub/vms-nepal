import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type AppRole = Database["public"]["Enums"]["app_role"];

export const meQueryKey = ["me"] as const;

export function useMe() {
  return useQuery({
    queryKey: meQueryKey,
    queryFn: async () => {
      const { data: s } = await supabase.auth.getSession();
      const user = s.session?.user;
      if (!user) return null;
      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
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
