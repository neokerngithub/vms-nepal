import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ui, useUI } from "@/lib/ui-store";
import { formatDate, isValidReport, recordsKey, REPORT_MIN, useRecords } from "@/lib/records";
import { useMe } from "@/lib/auth";
import { formatRs } from "@/lib/format";
import { UNITS, type UnitId } from "@/lib/land";
import { UnitSelect } from "@/components/Converter";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { locationPrefill } from "@/lib/map-location";

const MiniMap = lazy(() => import("@/components/map/MiniMap"));
const field = "tap w-full rounded-xl border bg-background px-3 placeholder:text-muted-foreground";
const unitLabel = (id: string) => UNITS.find((u) => u.id === id)?.label ?? id;

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <>
      <div className="fixed inset-0 z-[1000] bg-overlay" onClick={onClose} />
      <div className="sheet-up fixed inset-x-0 bottom-0 z-[1001] mx-auto flex max-h-[88dvh] max-w-xl flex-col overflow-hidden rounded-t-2xl border bg-card">
        <div className="flex shrink-0 items-center justify-between border-b px-4 py-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="press tap flex items-center justify-center rounded-full"><X /></button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4" style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}>{children}</div>
      </div>
    </>
  );
}

const empty = { lat: "", lng: "", district: "", municipality: "", ward: "", locality: "", address: "", cadastral_sheet: "", parcel_no: "", road_type: "", road_width_ft: "", market_rate: "", rate_unit: "aana" as UnitId, remarks: "" };

export function RecordForm() {
  const { form } = useUI();
  const qc = useQueryClient();
  const [v, setV] = useState(empty);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wardRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!form) return;
    const r = form.record;
    setErr(null);
    setV(r ? {
      lat: String(r.lat), lng: String(r.lng), district: r.district, municipality: r.municipality, ward: r.ward, locality: r.locality,
      address: r.address, cadastral_sheet: r.cadastral_sheet, parcel_no: r.parcel_no, road_type: r.road_type,
      road_width_ft: r.road_width_ft?.toString() ?? "", market_rate: String(r.market_rate), rate_unit: r.rate_unit as UnitId, remarks: r.remarks,
    } : { ...empty, ...locationPrefill({ ...form.coords, ...form.location }) });
    if (!r && !form.location?.ward) setTimeout(() => wardRef.current?.focus(), 150);
  }, [form]);

  if (!form) return null;
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((x) => ({ ...x, [k]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const lat = Number(v.lat), lng = Number(v.lng), rate = Number(v.market_rate);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !v.lat || !v.lng) return setErr("Enter valid coordinates.");
    if (!(rate > 0)) return setErr("Enter a market rate.");
    setBusy(true);
    const payload = {
      lat, lng, district: v.district, municipality: v.municipality, ward: v.ward, locality: v.locality, address: v.address,
      cadastral_sheet: v.cadastral_sheet, parcel_no: v.parcel_no, road_type: v.road_type,
      road_width_ft: v.road_width_ft ? Number(v.road_width_ft) : null, market_rate: rate, rate_unit: v.rate_unit, remarks: v.remarks,
    };
    const res = form.record
      ? await supabase.from("records").update(payload).eq("id", form.record.id)
      : await supabase.from("records").insert(payload);
    setBusy(false);
    if (res.error) return setErr(res.error.message);
    qc.invalidateQueries({ queryKey: recordsKey });
    qc.invalidateQueries({ queryKey: ["admin-overview"] });
    qc.invalidateQueries({ queryKey: ["admin-audit"] });
    ui.set({ form: null });
  }

  return (
    <Sheet title={form.record ? "Edit Record" : "Add Record"} onClose={() => ui.set({ form: null })}>
      <form onSubmit={save} className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <input className={field} inputMode="decimal" value={v.lat} onChange={set("lat")} placeholder="Latitude, e.g. 26.4525" />
          <input className={field} inputMode="decimal" value={v.lng} onChange={set("lng")} placeholder="Longitude, e.g. 87.2718" />
          <input className={field} value={v.district} onChange={set("district")} placeholder="District, e.g. Sunsari" />
          <input className={field} value={v.municipality} onChange={set("municipality")} placeholder="Municipality, e.g. Dharan" />
          <input ref={wardRef} className={field} value={v.ward} onChange={set("ward")} placeholder="Ward, e.g. 5" />
          <input className={field} value={v.locality} onChange={set("locality")} placeholder="Locality, e.g. Bhanu Chowk" />
        </div>
        {form.record && <input className={field} value={v.address} onChange={set("address")} placeholder="Address, e.g. Near Clock Tower" />}
        <div className="grid grid-cols-2 gap-2">
          <input className={field} value={v.cadastral_sheet} onChange={set("cadastral_sheet")} placeholder="Map sheet, e.g. 102-1188" />
          {form.record && <input className={field} value={v.parcel_no} onChange={set("parcel_no")} placeholder="Parcel (Kitta) no." />}
          <input className={field} value={v.road_type} onChange={set("road_type")} placeholder="Road type, e.g. Blacktop" />
          <input className={field} inputMode="decimal" value={v.road_width_ft} onChange={set("road_width_ft")} placeholder="Road width (ft)" />
          <input className={field} inputMode="decimal" value={v.market_rate} onChange={set("market_rate")} placeholder="Market rate (Rs.)" />
          <UnitSelect value={v.rate_unit} onChange={(u) => setV((x) => ({ ...x, rate_unit: u }))} />
        </div>
        <textarea className={`${field} min-h-20 py-2`} value={v.remarks} onChange={set("remarks")} placeholder="Remarks, e.g. Corner plot, river view" />
        {err && <p className="text-destructive">{err}</p>}
        <button disabled={busy} className="bg-brand press tap w-full rounded-xl font-semibold text-primary-foreground disabled:opacity-60">Save record</button>
      </form>
    </Sheet>
  );
}

export function RecordDetail() {
  const { detailId } = useUI();
  const { data: records } = useRecords();
  const { data: me } = useMe();
  const r = records?.find((x) => x.id === detailId);
  if (!detailId || !r) return null;
  const mine = r.created_by === me?.user.id;
  const rows: [string, string][] = [
    ["District", r.district], ["Municipality", r.municipality], ["Ward", r.ward], ["Locality", r.locality],
    ["Address", r.address], ["Map sheet", r.cadastral_sheet], ["Parcel no.", r.parcel_no],
    ["Road", [r.road_type, r.road_width_ft ? `${r.road_width_ft} ft` : ""].filter(Boolean).join(" · ")],
    ["Coordinates", `${r.lat.toFixed(6)}, ${r.lng.toFixed(6)}`], ["Recorded", formatDate(r.created_at)],
  ];
  return (
    <Sheet title="Record Details" onClose={() => ui.set({ detailId: null })}>
      <Suspense fallback={<div className="h-52 rounded-xl border" />}><MiniMap lat={r.lat} lng={r.lng} /></Suspense>
      <div className="mt-3 text-2xl font-bold text-verified">{formatRs(Number(r.market_rate))} <span className="text-sm font-normal text-muted-foreground">/ {unitLabel(r.rate_unit)}</span></div>
      <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">By {r.creator_name} {r.creator_verified && <VerifiedBadge />}</div>
      <dl className="mt-3 divide-y rounded-xl border">
        {rows.map(([k, val]) => <div key={k} className="flex justify-between gap-3 px-3 py-2 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="text-right">{val || "—"}</dd></div>)}
      </dl>
      {r.remarks && <p className="mt-3 rounded-xl bg-secondary p-3 text-sm">{r.remarks}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {mine
          ? <button onClick={() => ui.set({ detailId: null, form: { record: r } })} className="press tap col-span-2 rounded-xl border font-medium">Edit</button>
          : <button onClick={() => ui.set({ reportId: r.id })} className="press tap col-span-2 rounded-xl border font-medium">Report inaccuracy</button>}
      </div>
    </Sheet>
  );
}

export function ReportDialog() {
  const { reportId } = useUI();
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { setText(""); setMsg(null); }, [reportId]);
  if (!reportId) return null;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reportId) return;
    if (!isValidReport(text)) return setMsg(`Please describe the issue in at least ${REPORT_MIN} characters.`);
    const { error } = await supabase.from("record_reports").insert({ record_id: reportId, description: text.trim() });
    if (error) return setMsg(error.message);
    ui.set({ reportId: null });
  }
  return (
    <Sheet title="Report Record" onClose={() => ui.set({ reportId: null })}>
      <form onSubmit={submit} className="space-y-3">
        <textarea className={`${field} min-h-28 py-2`} value={text} onChange={(e) => setText(e.target.value)} placeholder="What is inaccurate? e.g. Rate is far above nearby sales" />
        <div className="text-xs text-muted-foreground">{text.trim().length}/{REPORT_MIN} characters minimum</div>
        {msg && <p className="text-sm text-destructive">{msg}</p>}
        <button disabled={!isValidReport(text)} className="bg-brand press tap w-full rounded-xl font-semibold text-primary-foreground disabled:opacity-50">Submit report</button>
      </form>
    </Sheet>
  );
}
