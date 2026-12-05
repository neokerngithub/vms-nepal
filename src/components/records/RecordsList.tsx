import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CloudUpload, Flag, Pencil, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { filterRecords, formatDate, recordsKey, useRecords, type PropertyRecord, type RecordFilter } from "@/lib/records";
import { useMe } from "@/lib/auth";
import { ui } from "@/lib/ui-store";
import { formatRs } from "@/lib/format";
import { UNITS } from "@/lib/land";
import { enqueueRecord, flushOutbox, getPendingRecordIds, useOutbox, discardLocalChange, retryRecordSync } from "@/lib/offline-outbox";

const tabs: [RecordFilter, string][] = [["total", "Total Records"], ["mine", "My Records"]];

export function RecordsList() {
  const { data: records = [], isLoading } = useRecords();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const outbox = useOutbox();
  const pendingIds = useMemo(() => getPendingRecordIds(outbox), [outbox]);
  const [msg, setMsg] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [f, setF] = useState<RecordFilter>("total");
  const list = useMemo(() => filterRecords(records, q, f, me?.user.id), [records, q, f, me?.user.id]);

  async function trash(id: string) {
    if (!confirm("Remove this record?")) return;
    const record = records.find((r) => r.id === id);
    if (!me?.isAdmin || !record) return;
    try {
      enqueueRecord({ ...record, status: "deleted", is_deleted: true }, "delete", record.updated_at);
      qc.setQueryData<PropertyRecord[]>(recordsKey, (rows = []) => rows.filter((r) => r.id !== id));
      void flushOutbox(qc);
    } catch { setMsg("Device storage is full. The record has not been removed."); }
  }

  return (
    <div className="mx-auto max-w-xl space-y-3 px-4 py-2">
      <div className="flex items-center gap-2 rounded-xl border bg-card px-3">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search location, address, ward, district" className="tap w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
      </div>
      <div className="relative grid grid-cols-2 rounded-xl border bg-card p-1">
        <span aria-hidden className="nav-pill absolute inset-y-1 left-1 rounded-lg bg-primary" style={{ width: "calc((100% - 0.5rem) / 2)", transform: `translate3d(${Math.max(tabs.findIndex(([id]) => id === f), 0) * 100}%,0,0)` }} />
        {tabs.map(([id, label]) => (
          <Button variant="ghost" key={id} onClick={() => setF(id)} className={`press tap relative z-10 rounded-lg px-1 text-sm font-medium transition-colors duration-300 ${f === id ? "text-primary-foreground" : "text-muted-foreground"}`}>{label}</Button>
        ))}
      </div>
      {msg && <p role="alert" className="text-sm text-destructive">{msg}</p>}
      {outbox.filter((item) => item.error).map((item) => <div key={item.record.id} role="alert" className="rounded-lg border border-destructive p-3 text-sm">
        <p>{item.record.locality || item.record.municipality || "Record"}: {item.error}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { retryRecordSync(item.record.id); void flushOutbox(qc); }}>Retry sync</Button>
          <Button variant="outline" onClick={() => { if (!confirm("Discard this local change and use the server version?")) return; discardLocalChange(item.record.id); qc.setQueryData<PropertyRecord[]>(recordsKey, (rows = []) => rows.filter((r) => r.id !== item.record.id)); void qc.invalidateQueries({ queryKey: recordsKey }); }}>Use server version</Button>
        </div>
      </div>)}
      {isLoading && <p className="text-center text-muted-foreground">Loading…</p>}
      {!isLoading && list.length === 0 && <p className="py-8 text-center text-muted-foreground">No records found.</p>}
      {list.map((r) => {
        const mine = r.created_by === me?.user.id;
        const pending = pendingIds.has(r.id);
        return (
          <div key={r.id} className="rounded-2xl border bg-card p-4">
            <Button variant="ghost" onClick={() => ui.set({ detailId: r.id })} className="press block h-auto w-full whitespace-normal p-0 text-left hover:bg-transparent">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{[r.locality, r.municipality, r.district].filter(Boolean).join(", ") || "Unnamed location"}</div>
                  <div className="text-xs text-muted-foreground">{r.area_type || "Area type n/a"}{r.ward ? ` · ${/ward/i.test(r.ward) ? r.ward : `Ward ${r.ward}`}` : ""}</div>
                </div>
                <div className="text-right">
                  <div className="text-base font-bold text-verified">{formatRs(Number(r.market_rate))}</div>
                  <div className="text-xs text-muted-foreground">per {UNITS.find((u) => u.id === r.rate_unit)?.label ?? r.rate_unit}</div>
                </div>
              </div>
              <div className="mt-2 text-sm text-muted-foreground">{r.road_type || "Road n/a"}{r.road_width_ft ? ` · ${r.road_width_ft} ft` : ""}</div>
              <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <span>{r.creator_name} · {formatDate(r.created_at)}</span>
                {pending && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                    <CloudUpload className="h-3 w-3" />Pending Sync
                  </span>
                )}
              </div>
            </Button>
            <div className="mt-3 flex justify-end gap-2">
              {mine && me?.isValuator && <Button variant="ghost" aria-label="Edit" onClick={() => ui.set({ form: { record: r } })} className="press tap flex items-center justify-center rounded-xl border"><Pencil className="h-4 w-4" /></Button>}
              {!mine && <Button variant="ghost" aria-label="Report" onClick={() => ui.set({ reportId: r.id })} className="press tap flex items-center justify-center rounded-xl border"><Flag className="h-4 w-4" /></Button>}
              {me?.isAdmin && <Button variant="ghost" aria-label="Delete" onClick={() => trash(r.id)} className="press tap flex items-center justify-center rounded-xl border text-destructive"><Trash2 className="h-4 w-4" /></Button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
