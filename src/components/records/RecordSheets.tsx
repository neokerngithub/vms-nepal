import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LocateFixed, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ui, useUI } from "@/lib/ui-store";
import { formatDate, isValidReport, recordsKey, REPORT_MIN, useRecords, type PropertyRecord } from "@/lib/records";
import { useMe } from "@/lib/auth";
import { formatRs } from "@/lib/format";
import { UNITS, type UnitId } from "@/lib/land";
import { UnitSelect } from "@/components/Converter";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { locationPrefill, reverseLocation } from "@/lib/map-location";
import { getCurrentLocation, LocationError } from "@/lib/geolocation";
import { enqueueOutbox, isNetworkFailure, isTempRecordId } from "@/lib/offline-outbox";

export const ROAD_TYPES = ["Blacktopped", "RCC", "Paved/Block", "Gravelled", "Earthen"];
export const AREA_TYPES = ["Residential", "Commercial", "Agricultural", "Industrial", "Residential / Commercial", "Residential / Agricultural", "Commercial / Industrial", "Residential / Industrial"];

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

const empty = { lat: "", lng: "", district: "", municipality: "", ward: "", locality: "", address: "", area_type: "", area_other: "", cadastral_sheet: "", parcel_no: "", road_type: "", road_other: "", road_width_ft: "", market_rate: "", rate_unit: "kattha" as UnitId, remarks: "" };

export function RecordForm() {
  const { form } = useUI();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [v, setV] = useState(empty);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wardRef = useRef<HTMLInputElement>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!form) return;
    const r = form.record;
    setErr(null);
    setV(r ? {
      lat: String(r.lat), lng: String(r.lng), district: r.district, municipality: r.municipality, ward: r.ward, locality: r.locality,
      address: r.address, area_type: AREA_TYPES.includes(r.area_type) || !r.area_type ? r.area_type : "Others", area_other: AREA_TYPES.includes(r.area_type) ? "" : r.area_type, cadastral_sheet: r.cadastral_sheet, parcel_no: r.parcel_no, road_type: ROAD_TYPES.includes(r.road_type) || !r.road_type ? r.road_type : "Others", road_other: ROAD_TYPES.includes(r.road_type) ? "" : r.road_type,
      road_width_ft: r.road_width_ft?.toString() ?? "", market_rate: String(r.market_rate), rate_unit: r.rate_unit as UnitId, remarks: r.remarks,
    } : { ...empty, ...locationPrefill({ ...form.coords, ...form.location }) });
    if (!r && !form.location?.ward) setTimeout(() => wardRef.current?.focus(), 150);
  }, [form]);

  if (!form) return null;
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((x) => ({ ...x, [k]: e.target.value }));

  function useCurrent() {
    setErr(null); setLocating(true);
    getCurrentLocation({ enableHighAccuracy: true, timeout: 20000 })
      .then(async (c) => {
        const lat = c.latitude, lng = c.longitude;
        setV((x) => ({ ...x, lat: lat.toFixed(6), lng: lng.toFixed(6) }));
        try {
          const f = await reverseLocation(lat, lng, new AbortController().signal);
          setV((x) => ({ ...x, district: f.district || x.district, municipality: f.municipality || x.municipality, ward: f.ward || x.ward }));
        } catch { setErr("Coordinates filled. Address lookup failed, enter it manually."); }
        setLocating(false);
      })
      .catch((error: unknown) => {
        setLocating(false);
        const issue = error instanceof LocationError ? error.issue : "off";
        ui.set({ locationPrompt: { issue, retry: useCurrent } });
      });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const lat = Number(v.lat), lng = Number(v.lng), rate = Number(v.market_rate);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !v.lat || !v.lng) return setErr("Enter valid coordinates.");
    if (!(rate > 0)) return setErr("Enter a market rate.");
    setBusy(true);
    const payload = {
      lat, lng, district: v.district, municipality: v.municipality, ward: v.ward, locality: v.locality, address: v.address, area_type: v.area_type === "Others" ? v.area_other.trim() : v.area_type,
      cadastral_sheet: v.cadastral_sheet, parcel_no: v.parcel_no, road_type: v.road_type === "Others" ? v.road_other.trim() : v.road_type,
      road_width_ft: v.road_width_ft ? Number(v.road_width_ft) : null, market_rate: rate, rate_unit: v.rate_unit, remarks: v.remarks,
    };
    const nowIso = new Date().toISOString();
    const previous = qc.getQueryData<PropertyRecord[]>(recordsKey) ?? [];
    const existing = form.record;
    const tempId = existing ? existing.id : `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimistic: PropertyRecord = existing
      ? { ...existing, ...payload, updated_at: nowIso }
      : {
          id: tempId,
          ...payload,
          created_by: me?.user.id ?? "",
          created_at: nowIso,
          updated_at: nowIso,
          status: "active",
          is_deleted: false,
          deleted_at: null,
          deleted_by: null,
          creator_name: me?.profile?.full_name || me?.user.email || "Valuator",
          creator_verified: me?.profile?.verification_status === "verified",
        };

    // Immediate optimistic UI update (<16ms)
    qc.setQueryData<PropertyRecord[]>(recordsKey, (curr = []) =>
      existing ? curr.map((r) => (r.id === existing.id ? optimistic : r)) : [optimistic, ...curr],
    );
    setBusy(false);
    ui.set({ form: null });

    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    if (offline || (existing && isTempRecordId(existing.id))) {
      enqueueOutbox(existing ? { op: "update", recordId: existing.id, payload } : { op: "create", tempId, payload });
      return;
    }

    try {
      const res = existing
        ? await supabase.from("records").update(payload).eq("id", existing.id)
        : await supabase.from("records").insert(payload).select("*").single();
      if (res.error) {
        if (isNetworkFailure(res.error)) {
          enqueueOutbox(existing ? { op: "update", recordId: existing.id, payload } : { op: "create", tempId, payload });
          return;
        }
        qc.setQueryData(recordsKey, previous);
        return;
      }
      if (!existing && "data" in res && res.data) {
        const created = res.data;
        qc.setQueryData<PropertyRecord[]>(recordsKey, (curr = []) =>
          curr.map((r) => (r.id === tempId ? { ...r, ...created, id: created.id } : r)),
        );
      }
      void qc.invalidateQueries({ queryKey: recordsKey });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
      void qc.invalidateQueries({ queryKey: ["admin-audit"] });
    } catch (error) {
      if (isNetworkFailure(error)) {
        enqueueOutbox(existing ? { op: "update", recordId: existing.id, payload } : { op: "create", tempId, payload });
      } else {
        qc.setQueryData(recordsKey, previous);
      }
    }
  }

  return (
    <Sheet title={form.record ? "Edit Record" : "Add Record"} onClose={() => ui.set({ form: null })}>
      <form onSubmit={save} className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <input className={field} inputMode="decimal" value={v.lat} onChange={set("lat")} placeholder="Latitude, e.g. 26.452512" />
          <input className={field} inputMode="decimal" value={v.lng} onChange={set("lng")} placeholder="Longitude, e.g. 87.271812" />
          <input className={field} value={v.district} onChange={set("district")} placeholder="District, e.g. Sunsari" />
          <input className={field} value={v.municipality} onChange={set("municipality")} placeholder="Municipality, e.g. Dharan" />
          <input ref={wardRef} className={field} value={v.ward} onChange={set("ward")} placeholder="Ward, e.g. 5" />
          <input className={field} value={v.locality} onChange={set("locality")} placeholder="Locality, e.g. Bhanu Chowk" />
        </div>
        {form.record && <input className={field} value={v.address} onChange={set("address")} placeholder="Address, e.g. Near Clock Tower" />}
        <div className="grid grid-cols-2 gap-2">
          <select className={`${field} col-span-2`} value={v.area_type} onChange={(e) => setV((x) => ({ ...x, area_type: e.target.value }))}>
            <option value="">Type of area</option>
            {AREA_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            <option value="Others">Others</option>
          </select>
          {v.area_type === "Others" && <input className={`${field} col-span-2`} value={v.area_other} onChange={set("area_other")} placeholder="Specify area type" />}
          {form.record && <input className={field} value={v.parcel_no} onChange={set("parcel_no")} placeholder="Parcel (Kitta) no." />}
          <select className={field} value={v.road_type} onChange={(e) => setV((x) => ({ ...x, road_type: e.target.value }))}>
            <option value="">Road type</option>
            {ROAD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            <option value="Others">Others</option>
          </select>
          <input className={field} inputMode="decimal" value={v.road_width_ft} onChange={set("road_width_ft")} placeholder="Road width (ft)" />
          {v.road_type === "Others" && <input className={`${field} col-span-2`} value={v.road_other} onChange={set("road_other")} placeholder="Specify road type" />}
          <input className={field} inputMode="decimal" value={v.market_rate} onChange={set("market_rate")} placeholder="Market rate (Rs.)" />
          <UnitSelect value={v.rate_unit} onChange={(u) => setV((x) => ({ ...x, rate_unit: u }))} />
        </div>
        <textarea className={`${field} min-h-20 py-2`} value={v.remarks} onChange={set("remarks")} placeholder="Remarks, e.g. Corner plot, river view" />
        {err && <p className="text-destructive">{err}</p>}
        <button type="button" onClick={useCurrent} disabled={locating} className="press tap flex w-full items-center justify-center gap-2 rounded-xl border font-medium disabled:opacity-60"><LocateFixed className="h-4 w-4" />{locating ? "Detecting location..." : "Use current location"}</button>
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
    ["District", r.district], ["Municipality", r.municipality], ["Ward", r.ward],
    ["Type of area", r.area_type], ["Address", r.address],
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
