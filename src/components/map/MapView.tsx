import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Layers, Plus, Search, X } from "lucide-react";
import { parseLatLng, type PropertyRecord } from "@/lib/records";
import { ui, useUI } from "@/lib/ui-store";
import { formatRs } from "@/lib/format";
import { UNITS } from "@/lib/land";
import { Button } from "@/components/ui/button";
import { reverseLocation, type InspectedLocation } from "@/lib/map-location";
import { getCurrentLocation, LocationError } from "@/lib/geolocation";

const SAT = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const OSM = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const pinIcon = L.divIcon({ className: "vms-pin-wrap", html: '<span class="vms-pin"></span>', iconSize: [24, 24], iconAnchor: [12, 30] });
const tempIcon = L.divIcon({ className: "vms-pin-wrap", html: '<span class="vms-pin vms-pin-temp"></span>', iconSize: [24, 24], iconAnchor: [12, 30] });
const meIcon = L.divIcon({ className: "vms-me", iconSize: [18, 18], iconAnchor: [9, 9] });

type Hit = { label: string; lat: number; lng: number };

export default function MapView({ records, active, canAdd }: { records: PropertyRecord[]; active: boolean; canAdd: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ sat: L.TileLayer; osm: L.TileLayer } | null>(null);
  const pins = useRef<L.LayerGroup | null>(null);
  const temp = useRef<L.Marker | null>(null);
  const me = useRef<L.Marker | null>(null);
  const lastPos = useRef<L.LatLng | null>(null);
  const centered = useRef(false);
  const [base, setBase] = useState<"sat" | "osm">("sat");
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [preview, setPreview] = useState<PropertyRecord | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<InspectedLocation | null>(null);
  const [resolving, setResolving] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const lastLookup = useRef(0);
  const { flyTo } = useUI();

  // init
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: false, maxZoom: 19 }).setView([28.3949, 84.124], 7);
    const sat = L.tileLayer(SAT, { maxZoom: 19, maxNativeZoom: 18 });
    const osm = L.tileLayer(OSM, { maxZoom: 19, maxNativeZoom: 18 });
    sat.addTo(m);
    layers.current = { sat, osm };
    pins.current = L.layerGroup().addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => inspect(e.latlng));
    m.on("contextmenu", (e: L.LeafletMouseEvent) => {
      inspect(e.latlng);
    });
    map.current = m;

    if (navigator.geolocation) {
      const id = navigator.geolocation.watchPosition(
        (p) => {
          setGpsError(null);
          const ll = L.latLng(p.coords.latitude, p.coords.longitude);
          lastPos.current = ll;
          if (!me.current) me.current = L.marker(ll, { icon: meIcon, interactive: false }).addTo(m);
          else me.current.setLatLng(ll);
          if (!centered.current) { centered.current = true; m.setView(ll, 17); } // recenter once only
        },
        (err) => setGpsError(err.message),
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
      );
      return () => { navigator.geolocation.clearWatch(id); m.remove(); map.current = null; };
    }
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { request.current?.abort(); }, []);

  function inspect(ll: L.LatLng) {
    request.current?.abort();
    dropTemp(ll);
    setPreview(null);
    setInspection({ lat: ll.lat, lng: ll.lng, district: "", municipality: "", ward: "" });
    setLookupError(null);
    setResolving(true);
    const controller = new AbortController();
    request.current = controller;
    const delay = Math.max(0, lastLookup.current + 1100 - Date.now());
    setTimeout(async () => {
      if (controller.signal.aborted) return;
      lastLookup.current = Date.now();
      try {
        const fields = await reverseLocation(ll.lat, ll.lng, controller.signal);
        if (!controller.signal.aborted) setInspection({ lat: ll.lat, lng: ll.lng, ...fields });
      } catch (error) {
        if (!controller.signal.aborted) setLookupError(error instanceof Error ? error.message : "Address lookup failed.");
      } finally { if (!controller.signal.aborted) setResolving(false); }
    }, delay);
  }

  function closeInspection() {
    request.current?.abort();
    setInspection(null);
    setResolving(false);
  }

  function dropTemp(ll: L.LatLng) {
    if (!map.current) return;
    if (temp.current) temp.current.setLatLng(ll);
    else temp.current = L.marker(ll, { icon: tempIcon }).addTo(map.current);
  }

  useEffect(() => { if (active) setTimeout(() => map.current?.invalidateSize(), 0); }, [active]);

  useEffect(() => {
    const m = map.current, l = layers.current;
    if (!m || !l) return;
    const [on, off] = base === "sat" ? [l.sat, l.osm] : [l.osm, l.sat];
    m.removeLayer(off); on.addTo(m);
  }, [base]);

  useEffect(() => {
    const g = pins.current;
    if (!g) return;
    g.clearLayers();
    records.forEach((r) => L.marker([r.lat, r.lng], { icon: pinIcon, bubblingMouseEvents: false }).on("click", () => { closeInspection(); setPreview(r); }).addTo(g));
  }, [records]);

  useEffect(() => {
    if (flyTo && map.current) { map.current.flyTo([flyTo.lat, flyTo.lng], 18); dropTemp(L.latLng(flyTo.lat, flyTo.lng)); }
  }, [flyTo]);

  // Nominatim autocomplete (Nepal)
  useEffect(() => {
    const coords = parseLatLng(q);
    if (coords) { setHits([{ label: `Go to ${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`, ...coords }]); return; }
    if (q.trim().length < 3) { setHits([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=np&limit=6&q=${encodeURIComponent(q)}`, { signal: ctrl.signal, headers: { "Accept-Language": "en" } });
        const data = (await res.json()) as { display_name: string; lat: string; lon: string }[];
        setHits(data.map((d) => ({ label: d.display_name, lat: Number(d.lat), lng: Number(d.lon) })));
      } catch { /* ignore aborted */ }
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  function choose(h: Hit) {
    setHits([]); setQ(h.label.startsWith("Go to") ? q : h.label);
    map.current?.flyTo([h.lat, h.lng], 17);
    inspect(L.latLng(h.lat, h.lng));
  }

  const [layersOpen, setLayersOpen] = useState(false);
  function recenter() {
    if (lastPos.current) { map.current?.flyTo(lastPos.current, 18); return; }
    getCurrentLocation()
      .then((c) => {
        setGpsError(null);
        const ll = L.latLng(c.latitude, c.longitude);
        lastPos.current = ll;
        if (map.current) { if (!me.current) me.current = L.marker(ll, { icon: meIcon, interactive: false }).addTo(map.current); else me.current.setLatLng(ll); map.current.flyTo(ll, 18); }
      })
      .catch((error: unknown) => {
        const issue = error instanceof LocationError ? error.issue : "off";
        setGpsError(error instanceof Error ? error.message : "Location unavailable.");
        ui.set({ locationPrompt: { issue, retry: recenter } });
      });
  }

  function addHere() {
    if (inspection) {
      ui.set({ form: { coords: { lat: inspection.lat, lng: inspection.lng }, location: { district: inspection.district, municipality: inspection.municipality, ward: inspection.ward } } });
      closeInspection();
      return;
    }
    const c = temp.current?.getLatLng() ?? lastPos.current ?? map.current?.getCenter();
    ui.set({ form: c ? { coords: { lat: c.lat, lng: c.lng } } : {} });
  }

  const unitLabel = (id: string) => UNITS.find((u) => u.id === id)?.label ?? id;

  return (
    <div className="relative h-full w-full">
      <div ref={el} className="h-full w-full" />

      <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+3.75rem)] z-[500] mx-auto max-w-md">
        <div className="flex items-center gap-2 rounded-full border border-border/80 bg-card/90 backdrop-blur-xl shadow-2xl px-4">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search place or 26.452512, 87.271812" className="tap w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          {q && <button aria-label="Clear search" onClick={() => { setQ(""); setHits([]); }} className="tap flex items-center justify-center"><X className="h-4 w-4" /></button>}
        </div>
        {hits.length > 0 && (
          <ul className="mt-1 overflow-hidden rounded-2xl border border-border/80 bg-card/95 backdrop-blur-xl shadow-2xl">
            {hits.map((h, i) => (
              <li key={i}><button onClick={() => choose(h)} className="tap w-full px-3 py-2 text-left text-sm hover:bg-secondary">{h.label}</button></li>
            ))}
          </ul>
        )}
      </div>

      <div className="absolute right-3 top-[calc(env(safe-area-inset-top)+7.5rem)] z-[500] flex flex-col items-end gap-2">
        <button aria-label="Map layers" aria-expanded={layersOpen} onClick={() => setLayersOpen((o) => !o)} className="press flex h-12 w-12 items-center justify-center rounded-full border border-border/80 bg-card/90 text-foreground shadow-2xl backdrop-blur-xl"><Layers className="h-5 w-5" /></button>
        {layersOpen && (
          <div className="tab-in flex flex-col gap-1 rounded-2xl border border-border/80 bg-card/90 p-1 shadow-2xl backdrop-blur-xl">
            {([["sat", "Satellite"], ["osm", "Standard"]] as const).map(([k, label]) => (
              <button key={k} onClick={() => { setBase(k); setLayersOpen(false); }} className={`press tap rounded-xl px-4 text-left text-sm font-medium transition-colors ${base === k ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"}`}>{label}</button>
            ))}
          </div>
        )}
      </div>

      <div className="absolute bottom-24 right-3 z-[500] flex flex-col items-end gap-3">
        <button aria-label="Current location" onClick={recenter} className={`press flex h-12 w-12 items-center justify-center rounded-full border border-border/80 bg-card/90 text-foreground shadow-2xl backdrop-blur-xl transition-opacity ${gpsError ? "opacity-50" : ""}`}><Crosshair className="h-5 w-5" strokeWidth={2} /></button>
        {canAdd && (
          <button onClick={addHere} aria-label="Add record" className="press flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"><Plus className="h-5 w-5" strokeWidth={2.25} /></button>
        )}
      </div>

      {inspection && <section aria-label="Inspected location" className="absolute inset-x-3 bottom-24 z-[600] mx-auto max-w-md rounded-lg border bg-card p-4 text-card-foreground shadow-sm">
        <div className="flex items-start justify-between gap-3"><div>{resolving ? <h2 className="font-semibold text-verified">Location inspection</h2> : inspection.ward ? <h2 className="font-semibold text-verified">{inspection.ward}</h2> : <h2 className="inline-flex items-center rounded-full border border-dashed px-2.5 py-0.5 text-sm font-medium text-muted-foreground">Ward --</h2>}<p className="mt-1 text-xs text-muted-foreground">{inspection.lat.toFixed(6)}, {inspection.lng.toFixed(6)}</p></div><Button variant="ghost" size="icon" aria-label="Close location inspection" className="tap shrink-0" onClick={closeInspection}><X /></Button></div>
        {resolving ? <p role="status" className="my-4 flex items-center gap-2 text-sm text-muted-foreground"><span className="h-2 w-2 shrink-0 rounded-full bg-verified motion-safe:animate-pulse" />Resolving Ward &amp; Address...</p> : <><dl className="my-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted-foreground">District</dt><dd className="break-words">{inspection.district || "Unavailable"}</dd></div><div><dt className="text-xs text-muted-foreground">Municipality</dt><dd className="break-words">{inspection.municipality || "Unavailable"}</dd></div></dl>{lookupError && <p role="status" className="mb-3 text-xs text-muted-foreground">{lookupError}</p>}</>}
        {canAdd && <Button disabled={resolving} onClick={addHere} className="press tap bg-brand w-full whitespace-normal text-primary-foreground"><Plus />Add Record at Location</Button>}
      </section>}

      {preview && (
        <div className="absolute inset-x-0 bottom-20 z-[600] rounded-t-2xl border-t bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xl font-bold text-verified">{formatRs(Number(preview.market_rate))} <span className="text-sm font-normal text-muted-foreground">/ {unitLabel(preview.rate_unit)}</span></div>
              <div className="truncate">{[preview.locality, preview.address].filter(Boolean).join(", ") || "Unnamed location"}</div>
              <div className="text-sm text-muted-foreground">{preview.road_type || "Road type n/a"}{preview.road_width_ft ? ` · ${preview.road_width_ft} ft` : ""}</div>
            </div>
            <button aria-label="Close" onClick={() => setPreview(null)} className="tap flex items-center justify-center"><X /></button>
          </div>
          <button onClick={() => { ui.set({ detailId: preview.id }); setPreview(null); }} className="bg-brand press tap mt-3 w-full rounded-xl font-semibold text-primary-foreground">View full details</button>
        </div>
      )}
    </div>
  );
}
