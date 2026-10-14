import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Layers, Plus, Search, X } from "lucide-react";
import { parseLatLng, type PropertyRecord } from "@/lib/records";
import { ui, useUI } from "@/lib/ui-store";
import { formatRs } from "@/lib/format";
import { UNITS } from "@/lib/land";

const SAT = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const OSM = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const pinIcon = L.divIcon({ className: "vms-pin", iconSize: [22, 22], iconAnchor: [11, 22] });
const tempIcon = L.divIcon({ className: "vms-pin vms-pin-temp", iconSize: [22, 22], iconAnchor: [11, 22] });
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
  const { flyTo } = useUI();

  // init
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, maxZoom: 19 }).setView([28.3949, 84.124], 7);
    const sat = L.tileLayer(SAT, { maxZoom: 19, maxNativeZoom: 18, attribution: "Esri World Imagery" });
    const osm = L.tileLayer(OSM, { maxZoom: 19, maxNativeZoom: 18, attribution: "© OpenStreetMap" });
    sat.addTo(m);
    layers.current = { sat, osm };
    pins.current = L.layerGroup().addTo(m);
    m.on("contextmenu", (e: L.LeafletMouseEvent) => {
      dropTemp(e.latlng);
      if (canAddRef.current) ui.set({ form: { coords: { lat: e.latlng.lat, lng: e.latlng.lng } } });
    });
    map.current = m;

    if (navigator.geolocation) {
      const id = navigator.geolocation.watchPosition(
        (p) => {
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

  const canAddRef = useRef(canAdd);
  canAddRef.current = canAdd;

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
    records.forEach((r) => L.marker([r.lat, r.lng], { icon: pinIcon }).on("click", () => setPreview(r)).addTo(g));
  }, [records]);

  useEffect(() => {
    if (flyTo && map.current) { map.current.flyTo([flyTo.lat, flyTo.lng], 18); dropTemp(L.latLng(flyTo.lat, flyTo.lng)); }
  }, [flyTo]);

  // Nominatim autocomplete (Nepal)
  useEffect(() => {
    const coords = parseLatLng(q);
    if (coords) { setHits([{ label: `Go to ${coords.lat}, ${coords.lng}`, ...coords }]); return; }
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
    dropTemp(L.latLng(h.lat, h.lng));
  }

  function recenter() {
    if (lastPos.current) map.current?.flyTo(lastPos.current, 18);
    else navigator.geolocation?.getCurrentPosition(
      (p) => map.current?.flyTo([p.coords.latitude, p.coords.longitude], 18),
      (err) => setGpsError(err.message), { enableHighAccuracy: true },
    );
  }

  function addHere() {
    const c = temp.current?.getLatLng() ?? lastPos.current ?? map.current?.getCenter();
    ui.set({ form: c ? { coords: { lat: c.lat, lng: c.lng } } : {} });
  }

  const unitLabel = (id: string) => UNITS.find((u) => u.id === id)?.label ?? id;

  return (
    <div className="relative h-full w-full">
      <div ref={el} className="h-full w-full" />

      <div className="absolute inset-x-3 top-3 z-[500] mx-auto max-w-md">
        <div className="flex items-center gap-2 rounded-xl border bg-card px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search place or 26.4525, 87.2718" className="tap w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          {q && <button aria-label="Clear search" onClick={() => { setQ(""); setHits([]); }} className="tap flex items-center justify-center"><X className="h-4 w-4" /></button>}
        </div>
        {hits.length > 0 && (
          <ul className="mt-1 overflow-hidden rounded-xl border bg-card">
            {hits.map((h, i) => (
              <li key={i}><button onClick={() => choose(h)} className="tap w-full px-3 py-2 text-left text-sm hover:bg-secondary">{h.label}</button></li>
            ))}
          </ul>
        )}
      </div>

      <button aria-label="Toggle basemap" onClick={() => setBase((b) => (b === "sat" ? "osm" : "sat"))} className="press tap absolute right-3 top-20 z-[500] flex items-center justify-center gap-1 rounded-xl border bg-card px-3 text-xs font-medium">
        <Layers className="h-4 w-4" />{base === "sat" ? "Standard" : "Satellite"}
      </button>

      <div className="absolute bottom-4 right-3 z-[500] flex flex-col items-end gap-3">
        <button aria-label="Current location" onClick={recenter} className="press flex h-12 w-12 items-center justify-center rounded-full border bg-card"><Crosshair className="h-5 w-5 text-verified" /></button>
        {canAdd && (
          <button onClick={addHere} className="press bg-brand shadow-glow flex h-12 items-center gap-2 rounded-full px-5 font-semibold text-primary-foreground"><Plus className="h-5 w-5" />Add Record</button>
        )}
      </div>

      {gpsError && <div className="absolute bottom-4 left-3 z-[500] max-w-[55%] rounded-xl border bg-card px-3 py-2 text-xs text-muted-foreground">GPS: {gpsError}</div>}

      {preview && (
        <div className="absolute inset-x-0 bottom-0 z-[600] rounded-t-2xl border-t bg-card p-4">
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
