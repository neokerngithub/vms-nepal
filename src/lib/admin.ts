import type { Profile } from "@/lib/auth";
import type { RecordRow } from "@/lib/records";
import type { GovRate } from "@/lib/rates";
import type { Database } from "@/integrations/supabase/types";

export type AdminProfile = Profile & { is_valuator: boolean };
export type ReportRow = Database["public"]["Tables"]["record_reports"]["Row"];
export type AdminOverview = { records: RecordRow[]; profiles: AdminProfile[]; rates: GovRate[]; reports: ReportRow[] };
export type DirectoryFilter = "all" | "NEC" | "DEAN";

export function valuatorDirectory(profiles: AdminProfile[], filter: DirectoryFilter) {
  return profiles.filter((p) => p.is_valuator && (filter === "all" || (p.verification_status === "verified" && p.verification_type === filter)));
}

export function overviewMetrics(data: AdminOverview) {
  const valuators = valuatorDirectory(data.profiles, "all");
  return {
    active: data.records.filter((r) => !r.is_deleted && r.status === "active").length,
    deleted: data.records.filter((r) => r.is_deleted).length,
    valuators: valuators.length,
    nec: valuatorDirectory(data.profiles, "NEC").length,
    dean: valuatorDirectory(data.profiles, "DEAN").length,
    pendingUsers: data.profiles.filter((p) => p.verification_status === "pending_approval").length,
    pendingRates: data.rates.filter((r) => r.approval_status === "pending_approval").length,
  };
}

export function recentRecords(records: RecordRow[]) {
  return [...records].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)).slice(0, 5);
}

export const canPermanentlyDelete = (r: Pick<RecordRow, "is_deleted" | "status">) => r.is_deleted && r.status !== "active";