import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type GovRate = Database["public"]["Tables"]["gov_rates"]["Row"];

/** Fiscal years descending 2089/90 → 2080/81. */
export const FISCAL_YEARS = Array.from({ length: 10 }, (_, i) => {
  const y = 2089 - i;
  return `${y}/${String((y + 1) % 100).padStart(2, "0")}`;
});
export const DEFAULT_FISCAL_YEAR = "2083/84";

const norm = (s: string) => s.trim().toLowerCase();

/** True when a non-rejected rate already exists for the same fiscal year + district/office. */
export function isDuplicateRate(rows: Pick<GovRate, "fiscal_year" | "district_office" | "approval_status">[], fiscalYear: string, office: string) {
  return rows.some((r) => r.approval_status !== "rejected" && r.fiscal_year === fiscalYear && norm(r.district_office) === norm(office));
}

export const ratesKey = ["gov-rates"] as const;

export function useRates() {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ratesKey,
    queryFn: async () => {
      if (!navigator.onLine) return qc.getQueryData<GovRate[]>(ratesKey) ?? [];
      const { data, error } = await supabase.from("gov_rates").select("*").order("district_office");
      if (error) throw error;
      return data;
    },
  });
}

/** Returns a URL the viewer can open: signed URL for uploaded PDFs, the link otherwise. */
export async function rateDocUrl(r: GovRate) {
  if (r.source_type === "pdf" && r.file_path) {
    const { data } = await supabase.storage.from("rate-docs").createSignedUrl(r.file_path, 3600);
    return data?.signedUrl ?? null;
  }
  return r.url;
}
