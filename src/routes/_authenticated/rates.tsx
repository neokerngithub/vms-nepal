import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { FileText, Link2, Plus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { canContributeRates, useMe } from "@/lib/auth";
import { DEFAULT_FISCAL_YEAR, FISCAL_YEARS, isDuplicateRate, rateDocUrl, ratesKey, useRates, type GovRate } from "@/lib/rates";
import { DocViewer } from "@/components/DocViewer";
import { driveEmbed } from "@/lib/drive";

export const Route = createFileRoute("/_authenticated/rates")({
  head: () => ({ meta: [{ title: "Government Rates Library — VMS" }, { name: "description", content: "District government land valuation rates by fiscal year" }, { property: "og:title", content: "Government Rates Library — VMS" }, { property: "og:description", content: "District government land valuation rates by fiscal year" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: RatesPage,
});

const field = "tap w-full rounded-xl border bg-background px-4";
const statusLabel: Record<string, string> = { approved: "Published", pending_approval: "In review", rejected: "Rejected" };

function RatesPage() {
  const { data: me } = useMe();
  const { data: rows = [] } = useRates();
  const [year, setYear] = useState(DEFAULT_FISCAL_YEAR);
  const [office, setOffice] = useState("");
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<{ url: string; title: string } | null>(null);

  const offices = useMemo(() => [...new Set(rows.filter((r) => r.approval_status === "approved").map((r) => r.district_office))].sort(), [rows]);
  const list = rows.filter((r) => r.approval_status === "approved" && r.fiscal_year === year && (!office || r.district_office === office));
  const mine = rows.filter((r) => r.submitted_by === me?.user.id && !me?.isAdmin);
  const allowContribute = !!me && canContributeRates(me.roles, me.profile?.verification_status);

  async function open(r: GovRate) {
    const url = await rateDocUrl(r);
    if (url) setViewing({ url, title: `${r.district_office} · ${r.fiscal_year}` });
  }

  return (
    <div className="mx-auto max-w-xl space-y-3 px-4 py-2">
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="District / Office" className={field} value={office} onChange={(e) => setOffice(e.target.value)}>
          <option value="">All districts / offices</option>
          {offices.map((o) => <option key={o}>{o}</option>)}
        </select>
        <select aria-label="Fiscal Year" className={field} value={year} onChange={(e) => setYear(e.target.value)}>
          {FISCAL_YEARS.map((y) => <option key={y}>{y}</option>)}
        </select>
      </div>

      {allowContribute ? (
        <button onClick={() => setAdding(true)} className="bg-brand press tap flex w-full items-center justify-center gap-2 rounded-xl font-semibold text-primary-foreground">
          <Plus className="h-5 w-5" />Contribute rates
        </button>
      ) : (
        <p className="rounded-xl border bg-card px-4 py-3 text-center text-xs text-muted-foreground">
          Only verified valuators and administrators can contribute government rates.
        </p>
      )}

      <div className="space-y-2">
        {list.length === 0 && <p className="py-6 text-center text-muted-foreground">No published rates for {year}.</p>}
        {list.map((r) => <RateRow key={r.id} r={r} onOpen={() => open(r)} />)}
      </div>

      {mine.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Your Contributions</h2>
          {mine.map((r) => <RateRow key={r.id} r={r} onOpen={() => open(r)} status />)}
        </section>
      )}

      {adding && allowContribute && <ContributeSheet rows={rows} isAdmin={!!me?.isAdmin} userId={me?.user.id ?? ""} onClose={() => setAdding(false)} />}
      {viewing && <DocViewer {...viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

export function RateRow({ r, onOpen, status }: { r: GovRate; onOpen: () => void; status?: boolean }) {
  const Icon = r.source_type === "pdf" ? FileText : Link2;
  return (
    <button onClick={onOpen} className="press flex min-h-[56px] w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left">
      <Icon className="h-5 w-5 shrink-0 text-verified" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{r.district_office}</div>
        <div className="text-sm text-muted-foreground">FY {r.fiscal_year}{r.source_type === "link" && driveEmbed(r.url) ? " · Google Drive" : ""}</div>
      </div>
      {status && <span className={`rounded-full px-2 py-1 text-xs ${r.approval_status === "rejected" ? "text-destructive" : r.approval_status === "approved" ? "text-verified" : "text-muted-foreground"} bg-secondary`}>{statusLabel[r.approval_status]}</span>}
    </button>
  );
}

function ContributeSheet({ rows, isAdmin, userId, onClose }: { rows: GovRate[]; isAdmin: boolean; userId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [year, setYear] = useState(DEFAULT_FISCAL_YEAR);
  const [office, setOffice] = useState("");
  const [kind, setKind] = useState<"pdf" | "link">("pdf");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!office.trim()) return setErr("Enter the district / office.");
    if (isDuplicateRate(rows, year, office)) return setErr(`Rates for ${office.trim()} in ${year} already exist or are in review.`);
    if (kind === "pdf" && !file) return setErr("Choose a PDF file.");
    if (kind === "link" && !/^https?:\/\//i.test(url.trim())) return setErr("Enter a valid link starting with http:// or https://.");
    setBusy(true);
    let file_path: string | null = null;
    if (kind === "pdf" && file) {
      file_path = `${userId}/${Date.now()}.pdf`;
      const up = await supabase.storage.from("rate-docs").upload(file_path, file, { contentType: "application/pdf" });
      if (up.error) { setBusy(false); return setErr(up.error.message); }
    }
    const { error } = await supabase.from("gov_rates").insert({
      fiscal_year: year, district_office: office.trim(), source_type: kind, file_path, url: kind === "link" ? url.trim() : null,
    });
    setBusy(false);
    if (error) return setErr(error.code === "23505" ? `Rates for ${office.trim()} in ${year} already exist.` : error.message);
    qc.invalidateQueries({ queryKey: ratesKey });
    onClose();
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-overlay" onClick={onClose} />
      <form onSubmit={submit} className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-xl space-y-3 rounded-t-2xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Contribute rates</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="tap flex items-center justify-center"><X /></button>
        </div>
        <select aria-label="Fiscal Year" className={field} value={year} onChange={(e) => setYear(e.target.value)}>
          {FISCAL_YEARS.map((y) => <option key={y}>{y}</option>)}
        </select>
        <input className={field} placeholder="District / Office, e.g. Malpot Karyalaya Kathmandu" value={office} onChange={(e) => setOffice(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          {(["pdf", "link"] as const).map((k) => (
            <button type="button" key={k} onClick={() => setKind(k)} className={`press tap rounded-xl border font-medium ${kind === k ? "bg-brand text-primary-foreground" : ""}`}>{k === "pdf" ? "Upload PDF" : "Paste link"}</button>
          ))}
        </div>
        {kind === "pdf"
          ? <input type="file" accept="application/pdf" className="block w-full text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          : <input className={field} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />}
        <p className="text-xs text-muted-foreground">{isAdmin ? "As an admin, this publishes immediately." : "An administrator will review your contribution before it's published."}</p>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <button disabled={busy} className="bg-brand press tap w-full rounded-xl font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Submitting…" : "Submit"}</button>
      </form>
    </>
  );
}
