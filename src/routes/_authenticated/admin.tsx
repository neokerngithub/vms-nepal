import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { Placeholder } from "@/components/Placeholder";
import { Avatar } from "@/components/VerifiedBadge";
import { useState } from "react";
import { rateDocUrl, ratesKey, useRates } from "@/lib/rates";
import { RateRow } from "./rates";
import { DocViewer } from "@/components/DocViewer";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin Console — VMS" }, { name: "description", content: "Verification approvals" }, { property: "og:title", content: "Admin Console — VMS" }, { property: "og:description", content: "Verification approvals" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AdminPage,
});

function AdminPage() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const pending = useQuery({
    queryKey: ["pending-verifications"],
    enabled: !!me?.isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*")
        .eq("verification_status", "pending_approval").order("verification_submitted_at");
      if (error) throw error;
      return data;
    },
  });

  const { data: rates = [] } = useRates();
  const [viewing, setViewing] = useState<{ url: string; title: string } | null>(null);
  const pendingRates = rates.filter((r) => r.approval_status === "pending_approval");
  async function moderate(id: string, approve: boolean) {
    await supabase.from("gov_rates").update({ approval_status: approve ? "approved" : "rejected" }).eq("id", id);
    qc.invalidateQueries({ queryKey: ratesKey });
  }

  if (me && !me.isAdmin) return <Placeholder title="Admins only" text="You don't have access to this page." />;

  async function review(id: string, approve: boolean) {
    await supabase.rpc("review_verification", { _user_id: id, _approve: approve });
    qc.invalidateQueries({ queryKey: ["pending-verifications"] });
  }

  return (
    <div className="mx-auto max-w-xl space-y-3 p-4">
      <h2 className="text-lg font-semibold">Verification requests</h2>
      {pending.data?.length === 0 && <p className="text-muted-foreground">No pending NEC / DEAN requests.</p>}
      {pending.data?.map((p) => (
        <div key={p.id} className="rounded-2xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <Avatar url={p.avatar_url} name={p.full_name || p.email} />
            <div className="min-w-0">
              <div className="truncate font-semibold">{p.full_name || "Unnamed"}</div>
              <div className="truncate text-sm text-muted-foreground">{p.email}</div>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
            <div><dt className="text-muted-foreground">Type</dt><dd>{p.verification_type}</dd></div>
            <div><dt className="text-muted-foreground">Number</dt><dd>{p.registration_number}</dd></div>
            <div><dt className="text-muted-foreground">Passout</dt><dd>{p.passout_year}</dd></div>
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => review(p.id, false)} className="press tap rounded-xl border font-medium">Reject</button>
            <button onClick={() => review(p.id, true)} className="bg-brand press tap rounded-xl font-semibold text-primary-foreground">Approve</button>
          </div>
        </div>
      ))}

      <h2 className="pt-4 text-lg font-semibold">Rate contributions</h2>
      {pendingRates.length === 0 && <p className="text-muted-foreground">No rates waiting for review.</p>}
      {pendingRates.map((r) => (
        <div key={r.id} className="space-y-2">
          <RateRow r={r} onOpen={async () => { const url = await rateDocUrl(r); if (url) setViewing({ url, title: r.district_office }); }} />
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => moderate(r.id, false)} className="press tap rounded-xl border font-medium">Reject</button>
            <button onClick={() => moderate(r.id, true)} className="bg-brand press tap rounded-xl font-semibold text-primary-foreground">Publish</button>
          </div>
        </div>
      ))}
      {viewing && <DocViewer {...viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
