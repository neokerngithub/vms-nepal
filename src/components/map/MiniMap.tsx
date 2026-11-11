import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const icon = L.divIcon({ className: "vms-pin-wrap", html: '<span class="vms-pin"></span>', iconSize: [24, 24], iconAnchor: [12, 30] });

/** Interactive mini-map locked to one property's coordinates. */
export default function MiniMap({ lat, lng }: { lat: number; lng: number }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: true, dragging: false, maxZoom: 19, scrollWheelZoom: "center", touchZoom: "center", doubleClickZoom: "center" }).setView([lat, lng], 18);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, maxNativeZoom: 18 }).addTo(m);
    L.marker([lat, lng], { icon }).addTo(m);
    return () => { m.remove(); };
  }, [lat, lng]);
  return <div ref={el} className="h-52 w-full overflow-hidden rounded-xl border" />;
}
