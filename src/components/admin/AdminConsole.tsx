import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { Activity, Archive, ArrowRight, Check, FileText, Flag, LayoutDashboard, Pencil, RotateCcw, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, VerifiedBadge } from "@/components/VerifiedBadge";
import { DocViewer } from "@/components/DocViewer";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { canPermanentlyDelete, overviewMetrics, recentRecords, valuatorDirectory, type AdminOverview, type DirectoryFilter } from "@/lib/admin";
import { formatDate, recordsKey, type RecordRow } from "@/lib/records";
import { formatRs } from "@/lib/format";
import { FISCAL_YEARS, rateDocUrl, ratesKey, type GovRate } from "@/lib/rates";
import { ui } from "@/lib/ui-store";

const adminKey = ["admin-overview"] as const;
const hubs = [
  { id: "reports", label: "Reported records", icon: Flag },
  { id: "verification", label: "Registrations", icon: ShieldCheck },
  { id: "directory", label: "Valuators", icon: Users },
  { id: "rates", label: "Government rates", icon: FileText },
  { id: "audit", label: "Audit log", icon: Activity },
  { id: "bin", label: "Recycle bin", icon: Archive },
] as const;
type Hub = typeof hubs[number]["id"];
const field = "tap w-full rounded-lg border bg-background px-3 text-sm";
const timestamp = (value: string) => `${formatDate(value)} · ${new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
const location = (r: RecordRow) => r.locality || r.address || r.district || "Untitled property";

function Modal({ title, description, onClose, children }: { title: string; description: string; onClose: () => void; children: React.ReactNode }) {
  return <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-[1100] bg-overlay" />
    <Dialog.Content className="fixed left-1/2 top-1/2 z-[1101] max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border bg-card p-5">
      <div className="mb-2 flex items-center justify-between gap-3"><Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title><Dialog.Close asChild><Button variant="ghost" className="tap" size="icon" aria-label="Close"><X /></Button></Dialog.Close></div>
      <Dialog.Description className="mb-4 text-sm text-muted-foreground">{description}</Dialog.Description>{children}
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}

function Section({ title, count, children }: { title: string; count?: number | undefined; children: React.ReactNode }) {
  return <section className="space-y-4"><div className="flex items-center gap-3 border-b pb-3"><h2 className="text-lg font-semibold">{title}</h2>{count !== undefined && <span className="text-sm text-muted-foreground">{count}</span>}</div>{children}</section>;
}
const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-8 text-center text-sm text-muted-foreground">{children}</p>;

export function AdminConsole() {
  const { data: me, isPending: mePending } = useMe();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"dashboard" | "moderation">("dashboard");
  const [hub, setHub] = useState<Hub>("reports");
  const [filter, setFilter] = useState<DirectoryFilter>("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ url: string; title: string } | null>(null);
  const [editing, setEditing] = useState<GovRate | null>(null);
  const [deleting, setDeleting] = useState<RecordRow | null>(null);
  const [page, setPage] = useState(0);
  const overview = useQuery({ queryKey: adminKey, enabled: !!me?.isAdmin, queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_overview");
    if (error) throw error;
    return data as unknown as AdminOverview;
  }});
  const audit = useQuery({ queryKey: ["admin-audit", page], enabled: !!me?.isAdmin && tab === "moderation" && hub === "audit", queryFn: async () => {
    const { data, error, count } = await supabase.from("audit_logs").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false }).range(page * 50, page * 50 + 49);
    if (error) throw error;
    return { rows: data, count: count ?? 0 };
  }});

  async function act(work: () => PromiseLike<{ error: { message: string } | null }>, success: string) {
    setBusy(true); setError(null); setNotice(null);
    try {
      const result = await work();
      if (result.error) throw new Error(result.error.message);
      await Promise.all([qc.invalidateQueries({ queryKey: adminKey }), qc.invalidateQueries({ queryKey: ["admin-audit"] }), qc.invalidateQueries({ queryKey: recordsKey }), qc.invalidateQueries({ queryKey: ratesKey }), qc.invalidateQueries({ queryKey: ["me"] })]);
      setNotice(success); return true;
    } catch (e) { setError(e instanceof Error ? e.message : "The action could not be completed."); return false; }
    finally { setBusy(false); }
  }
  async function openRate(r: GovRate) {
    setError(null);
    try { const url = await rateDocUrl(r); if (!url) throw new Error("The document is unavailable."); setViewing({ url, title: `${r.district_office} · ${r.fiscal_year}` }); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to open document."); }
  }
  const jump = (target: Hub) => { setHub(target); setTab("moderation"); setNotice(null); setError(null); };

  if (mePending) return <Empty>Loading administrator access…</Empty>;
  if (!me?.isAdmin) return <Empty>Administrator access required.</Empty>;
  if (overview.isPending) return <Empty>Loading administrator overview…</Empty>;
  if (overview.error || !overview.data) return <div className="p-6 text-center"><p className="text-destructive">Unable to load the administrator overview.</p><Button className="tap mt-3" variant="outline" onClick={() => overview.refetch()}><RotateCcw />Retry</Button></div>;
  const data = overview.data;
  const metrics = overviewMetrics(data);
  const pending = data.profiles.filter((p) => p.verification_status === "pending_approval");
  const bin = data.records.filter((r) => r.is_deleted);
  const directory = valuatorDirectory(data.profiles, filter).filter((p) => `${p.full_name} ${p.email ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  const userName = (id: string | null) => data.profiles.find((p) => p.id === id)?.full_name || data.profiles.find((p) => p.id === id)?.email || (id ? "Deleted account" : "System");
  const asProperty = (r: RecordRow) => ({ ...r, creator_name: userName(r.created_by), creator_verified: data.profiles.find((p) => p.id === r.created_by)?.verification_status === "verified" });
  const recordControls = (r: RecordRow) => <div className="flex flex-wrap gap-2">
    <Button className="tap" variant="outline" onClick={() => ui.set({ form: { record: asProperty(r) } })}><Pencil />Edit</Button>
    {!r.is_deleted && <Button disabled={busy} className="tap" variant="outline" onClick={() => act(() => supabase.from("records").update({ status: "deleted", is_deleted: true }).eq("id", r.id).select().single(), "Record moved to the recycle bin.")}><Trash2 />Move to bin</Button>}
  </div>;

  return <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase text-verified">VMS Nepal</p><h2 className="mt-1 text-2xl font-semibold">Administrative oversight</h2></div><Button className="tap" variant="ghost" aria-label="Refresh administrator overview" disabled={busy || overview.isFetching} onClick={() => { qc.invalidateQueries({ queryKey: adminKey }); qc.invalidateQueries({ queryKey: ["admin-audit"] }); }}><RotateCcw /></Button></div>
    <div role="tablist" aria-label="Admin console" className="flex border-b">
      <Button role="tab" aria-selected={tab === "dashboard"} className={`tap rounded-none px-4 ${tab === "dashboard" ? "border-b-2 border-verified text-verified" : "text-muted-foreground"}`} variant="ghost" onClick={() => setTab("dashboard")}><LayoutDashboard />Dashboard</Button>
      <Button role="tab" aria-selected={tab === "moderation"} className={`tap rounded-none px-4 ${tab === "moderation" ? "border-b-2 border-verified text-verified" : "text-muted-foreground"}`} variant="ghost" onClick={() => setTab("moderation")}><ShieldCheck />Moderation</Button>
    </div>
    {error && <p role="alert" className="rounded-lg border border-destructive p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="text-sm text-verified">{notice}</p>}
    {tab === "dashboard" ? <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-5"><Archive className="mb-4 text-brand-cyan" /><h3 className="text-sm text-muted-foreground">Total records</h3><p className="mt-1 text-3xl font-semibold">{metrics.active + metrics.deleted}</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm"><span className="text-verified">{metrics.active} active</span><span className="text-muted-foreground">{metrics.deleted} in recycle bin</span></div></div>
        <div className="rounded-lg border bg-card p-5"><Users className="mb-4 text-verified" /><h3 className="text-sm text-muted-foreground">Registered valuators</h3><p className="mt-1 text-3xl font-semibold">{metrics.valuators}</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"><span>{metrics.nec} NEC verified</span><span>{metrics.dean} DEAN verified</span></div></div>
        <div className="rounded-lg border bg-card p-5"><ShieldCheck className="mb-4 text-brand-cyan" /><h3 className="text-sm text-muted-foreground">Pending moderation</h3><p className="mt-1 text-3xl font-semibold">{metrics.pendingUsers + metrics.pendingRates}</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"><span>{metrics.pendingUsers} registrations</span><span>{metrics.pendingRates} rates</span></div></div>
      </div>
      <div className="flex flex-wrap gap-3"><Button className="tap" onClick={() => jump("verification")}><ShieldCheck />Verify Users<ArrowRight /></Button><Button className="tap" variant="outline" onClick={() => jump("rates")}><FileText />Review Pending Submissions<ArrowRight /></Button></div>
      <Section title="Recent property activity"><div className="divide-y">{recentRecords(data.records).map((r) => <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="break-words font-medium">{location(r)}</p><p className="mt-1 text-xs text-muted-foreground">{userName(r.created_by)} · {timestamp(r.updated_at)} · {r.is_deleted ? "In recycle bin" : r.created_at === r.updated_at ? "Added" : "Updated"}</p></div><span className="text-sm text-verified">{formatRs(Number(r.market_rate))} / {r.rate_unit}</span></div>)}{data.records.length === 0 && <Empty>No property activity yet.</Empty>}</div></Section>
    </div> : <div className="space-y-6">
      <div role="tablist" aria-label="Moderation queues" className="flex flex-wrap gap-2">{hubs.map(({ id, label, icon: Icon }) => <Button key={id} role="tab" aria-selected={hub === id} className="tap" variant={hub === id ? "secondary" : "ghost"} onClick={() => setHub(id)}><Icon />{label}</Button>)}</div>
      {hub === "reports" && <Section title="Reported records" count={data.reports.length}>{!data.reports.length && <Empty>No reports waiting for review.</Empty>}{data.reports.map((report) => {
        const r = data.records.find((r) => r.id === report.record_id);
        return <article key={report.id} className="space-y-3 rounded-lg border bg-card p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{r ? location(r) : "Unavailable record"}</h3><p className="mt-1 text-xs text-muted-foreground">Reported by {userName(report.reporter_id)} · {timestamp(report.created_at)}</p></div><Flag className="shrink-0 text-brand-cyan" /></div><p className="whitespace-pre-wrap break-words text-sm">{report.description}</p><p className="break-all text-xs text-muted-foreground">Record ID: {report.record_id}</p>{r && <div className="space-y-2 text-sm"><p>{r.address || r.district} · {formatRs(Number(r.market_rate))} / {r.rate_unit}</p><p>{r.road_type || "Road unspecified"} · {r.road_width_ft ?? "—"} ft · Sheet {r.cadastral_sheet || "—"}</p><Button variant="outline" className="tap" onClick={() => ui.set({ form: { record: asProperty(r) } })}><Pencil />Review / edit record</Button></div>}<div className="flex flex-wrap gap-2"><Button disabled={busy} variant="outline" className="tap" onClick={() => act(() => supabase.rpc("admin_resolve_report", { _report_id: report.id, _remove_record: false }), "Report dismissed.")}><X />Dismiss</Button>{r && !r.is_deleted && <Button disabled={busy} variant="destructive" className="tap" onClick={() => act(() => supabase.rpc("admin_resolve_report", { _report_id: report.id, _remove_record: true }), "Record moved to the recycle bin and report resolved.")}><Trash2 />Remove record</Button>}</div></article>;
      })}</Section>}
      {hub === "verification" && <Section title="Unverified registrations" count={pending.length}>{!pending.length && <Empty>No pending NEC / DEAN requests.</Empty>}{pending.map((p) => <article key={p.id} className="rounded-lg border bg-card p-4"><div className="flex items-center gap-3"><Avatar url={p.avatar_url} name={p.full_name || p.email} /><div className="min-w-0"><h3 className="break-words font-semibold">{p.full_name || "Unnamed"}</h3><p className="break-all text-sm text-muted-foreground">{p.email}</p></div></div><dl className="my-4 grid grid-cols-3 gap-3 text-sm"><div><dt className="text-muted-foreground">Credential</dt><dd>{p.verification_type || "—"}</dd></div><div><dt className="text-muted-foreground">Number</dt><dd className="break-all">{p.registration_number || "—"}</dd></div><div><dt className="text-muted-foreground">Membership year</dt><dd>{p.passout_year || "—"}</dd></div></dl><div className="flex gap-2"><Button disabled={busy} className="tap" onClick={() => act(() => supabase.rpc("review_verification", { _user_id: p.id, _approve: true }), "Valuator verified.")}><Check />Verify</Button><Button disabled={busy} variant="outline" className="tap" onClick={() => act(() => supabase.rpc("review_verification", { _user_id: p.id, _approve: false }), "Verification rejected.")}><X />Reject</Button></div></article>)}</Section>}
      {hub === "directory" && <Section title="Registered valuators" count={directory.length}><div className="flex flex-wrap gap-2" role="tablist" aria-label="Valuator verification filters">{(["all", "NEC", "DEAN"] as const).map((f) => <Button key={f} role="tab" aria-selected={filter === f} className="tap" variant={filter === f ? "secondary" : "ghost"} onClick={() => setFilter(f)}>{f === "all" ? "All" : `${f} Verified`}</Button>)}</div><input aria-label="Search valuators" className={field} placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} /><div className="divide-y">{directory.map((p) => <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="flex min-w-0 items-center gap-3"><Avatar url={p.avatar_url} name={p.full_name} /><div className="min-w-0"><p className="break-words font-medium">{p.full_name || "Unnamed"}</p><p className="break-all text-xs text-muted-foreground">{p.email}</p><p className="mt-1 text-xs text-muted-foreground">{p.verification_type || "No credential"} · Membership {p.passout_year || "—"}</p></div></div>{p.verification_status === "verified" && <VerifiedBadge />}</div>)}</div>{!directory.length && <Empty>No matching valuators.</Empty>}</Section>}
      {hub === "rates" && <Section title="Government rate approvals" count={data.rates.length}>{!data.rates.length && <Empty>No rates waiting for review.</Empty>}{data.rates.map((r) => <article key={r.id} className="space-y-3 rounded-lg border bg-card p-4"><h3 className="break-words font-semibold">{r.district_office}</h3><p className="text-xs text-muted-foreground">FY {r.fiscal_year} · {userName(r.submitted_by)} · {timestamp(r.created_at)}</p><div className="flex flex-wrap gap-2"><Button variant="outline" className="tap" onClick={() => openRate(r)}><FileText />View document</Button><Button variant="outline" className="tap" onClick={() => setEditing(r)}><Pencil />Edit</Button><Button disabled={busy} className="tap" onClick={() => act(() => supabase.from("gov_rates").update({ approval_status: "approved" }).eq("id", r.id).select().single(), "Government rates approved.")}><Check />Approve</Button><Button disabled={busy} variant="outline" className="tap" onClick={() => act(() => supabase.from("gov_rates").update({ approval_status: "rejected" }).eq("id", r.id).select().single(), "Government rates declined.")}><X />Decline</Button></div></article>)}</Section>}
      {hub === "bin" && <Section title="Recycle bin" count={bin.length}>{!bin.length && <Empty>The recycle bin is empty.</Empty>}{bin.map((r) => <article key={r.id} className="space-y-3 rounded-lg border bg-card p-4"><h3 className="break-words font-semibold">{location(r)}</h3><p className="text-sm text-muted-foreground">{r.district} · {userName(r.created_by)} · {timestamp(r.updated_at)}</p><p className="break-all text-xs text-muted-foreground">{r.id}</p>{recordControls(r)}<div className="flex flex-wrap gap-2"><Button disabled={busy} variant="outline" className="tap" onClick={() => act(() => supabase.from("records").update({ status: "active", is_deleted: false }).eq("id", r.id).select().single(), "Record restored to public view.")}><RotateCcw />Restore</Button><Button disabled={busy || !canPermanentlyDelete(r)} variant="destructive" className="tap" onClick={() => setDeleting(r)}><Trash2 />Permanently Delete</Button></div></article>)}</Section>}
      {hub === "audit" && <Section title="Audit log" count={audit.data?.count}>{audit.isPending ? <Empty>Loading audit history…</Empty> : audit.error ? <p role="alert" className="text-destructive">Unable to load audit history.</p> : <><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b text-xs text-muted-foreground"><tr>{["User", "Action", "Entity ID", "Timestamp"].map((label) => <th className="px-3 py-3 font-medium" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y">{audit.data?.rows.map((log) => <tr key={log.id}><td className="min-w-36 px-3 py-3">{userName(log.actor_id)}</td><td className="px-3 py-3"><p className="whitespace-nowrap">{log.action.replaceAll("_", " ")}</p><p className="text-xs text-muted-foreground">{log.entity_type}</p></td><td className="px-3 py-3 font-mono text-xs">{log.entity_id}</td><td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">{timestamp(log.created_at)}</td></tr>)}</tbody></table></div>{audit.data?.rows.length === 0 && <Empty>No audit entries yet.</Empty>}<div className="flex items-center justify-between gap-2"><Button className="tap" variant="outline" disabled={!page} onClick={() => setPage((p) => p - 1)}>Newer</Button><span className="text-xs text-muted-foreground">Page {page + 1}</span><Button className="tap" variant="outline" disabled={(page + 1) * 50 >= (audit.data?.count ?? 0)} onClick={() => setPage((p) => p + 1)}>Older</Button></div></>}</Section>}
    </div>}
    {viewing && <DocViewer {...viewing} onClose={() => setViewing(null)} />}
    {editing && <RateEdit rate={editing} busy={busy} onClose={() => setEditing(null)} onSave={async (payload) => { if (await act(() => supabase.from("gov_rates").update(payload).eq("id", editing.id).select().single(), "Rate submission updated.")) setEditing(null); }} />}
    {deleting && <Modal title="Permanently delete record?" description="This cannot be undone. The property and its reports will be removed. Audit history will be retained." onClose={() => setDeleting(null)}><p className="mb-4 break-words font-semibold">{location(deleting)}</p><div className="flex flex-wrap gap-2"><Button className="tap" variant="outline" disabled={busy} onClick={() => setDeleting(null)}>Cancel</Button><Button className="tap" variant="destructive" disabled={busy} onClick={async () => { if (await act(() => supabase.rpc("admin_permanently_delete_record", { _record_id: deleting.id }), "Record permanently deleted; audit history retained.")) setDeleting(null); }}><Trash2 />Confirm permanent deletion</Button></div></Modal>}
  </div>;
}

function RateEdit({ rate, busy, onClose, onSave }: { rate: GovRate; busy: boolean; onClose: () => void; onSave: (payload: { district_office: string; fiscal_year: string; url?: string }) => Promise<void> }) {
  const [office, setOffice] = useState(rate.district_office);
  const [year, setYear] = useState(rate.fiscal_year);
  const [url, setUrl] = useState(rate.url ?? "");
  const [error, setError] = useState<string | null>(null);
  return <Modal title="Edit rate submission" description={`${rate.district_office} · FY ${rate.fiscal_year}`} onClose={onClose}><form className="space-y-4" onSubmit={async (e) => {
    e.preventDefault(); setError(null);
    if (!office.trim()) return setError("Enter the district / office.");
    if (rate.source_type === "link" && !/^https?:\/\//i.test(url.trim())) return setError("Enter a valid http:// or https:// link.");
    await onSave({ district_office: office.trim(), fiscal_year: year, ...(rate.source_type === "link" ? { url: url.trim() } : {}) });
  }}><label className="block space-y-2 text-sm"><span>District / Office</span><input required className={field} value={office} onChange={(e) => setOffice(e.target.value)} /></label><label className="block space-y-2 text-sm"><span>Fiscal Year</span><select className={field} value={year} onChange={(e) => setYear(e.target.value)}>{FISCAL_YEARS.map((y) => <option key={y}>{y}</option>)}</select></label>{rate.source_type === "link" && <label className="block space-y-2 text-sm"><span>Document link</span><input type="url" required className={field} value={url} onChange={(e) => setUrl(e.target.value)} /></label>}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button disabled={busy} className="tap w-full" type="submit"><Check />Save changes</Button></form></Modal>;
}
