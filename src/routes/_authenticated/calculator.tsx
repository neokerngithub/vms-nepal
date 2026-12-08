import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { UnitSelect } from "@/components/Converter";
import { valuate, type UnitId } from "@/lib/land";
import { formatArea, formatRs } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/calculator")({
  head: () => ({ meta: [{ title: "Advanced Calculator — VMS" }, { name: "description", content: "Fair market and distress value calculator" }, { property: "og:title", content: "Advanced Calculator — VMS" }, { property: "og:description", content: "Fair market and distress value calculator" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CalculatorPage,
});

const field = "tap w-full rounded-xl border bg-background px-3 placeholder:text-muted-foreground";
const defaults = { area: "", areaUnit: "kattha" as UnitId, gov: "", govUnit: "kattha" as UnitId, market: "", marketUnit: "kattha" as UnitId, govShare: 40, distress: 85 };

function CalculatorPage() {
  const [s, setS] = useState(defaults);
  const set = <K extends keyof typeof defaults>(k: K, v: (typeof defaults)[K]) => setS((x) => ({ ...x, [k]: v }));
  const r = valuate({
    area: Number(s.area) || 0, areaUnit: s.areaUnit,
    govRate: Number(s.gov) || 0, govUnit: s.govUnit,
    marketRate: Number(s.market) || 0, marketUnit: s.marketUnit,
    govShare: s.govShare, distressPct: s.distress,
  });

  return (
    <div className="mx-auto max-w-xl space-y-3 px-4 py-2">
      <div className="space-y-3 rounded-2xl border bg-card px-4 py-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Inputs</h2>
          <button aria-label="Reset form" onClick={() => setS(defaults)} className="press tap flex items-center justify-center rounded-xl border"><RotateCcw className="h-5 w-5" /></button>
        </div>
        <Row label="Land Area"><input className={field} inputMode="decimal" value={s.area} onChange={(e) => set("area", e.target.value)} placeholder="e.g. 4" /><UnitSelect value={s.areaUnit} onChange={(u) => set("areaUnit", u)} /></Row>
        <Row label="Government Rate (Rs. per unit)"><input className={field} inputMode="decimal" value={s.gov} onChange={(e) => set("gov", e.target.value)} placeholder="e.g. 800000" /><UnitSelect value={s.govUnit} onChange={(u) => set("govUnit", u)} /></Row>
        <Row label="Market Rate (Rs. per unit)"><input className={field} inputMode="decimal" value={s.market} onChange={(e) => set("market", e.target.value)} placeholder="e.g. 2500000" /><UnitSelect value={s.marketUnit} onChange={(u) => set("marketUnit", u)} /></Row>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Gov Share</span><span className="font-semibold">{s.govShare}%</span></div>
          <input type="range" min={0} max={100} value={s.govShare} onChange={(e) => set("govShare", Number(e.target.value))} className="w-full accent-verified" />
          <div className="flex justify-between"><span className="text-muted-foreground">Market Share</span><span className="font-semibold">{100 - s.govShare}%</span></div>
          <input type="range" min={0} max={100} value={100 - s.govShare} onChange={(e) => set("govShare", 100 - Number(e.target.value))} className="w-full accent-verified" />
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Distress Discount</span><span className="font-semibold">{s.distress}%</span></div>
          <input type="range" min={0} max={100} value={s.distress} onChange={(e) => set("distress", Number(e.target.value))} className="w-full accent-verified" />
        </div>
      </div>

      {r.fmv > 0 && <div className="space-y-2 rounded-2xl border bg-card p-4">
        <div className="text-sm text-muted-foreground">Total Area: <span className="text-foreground">{formatArea(r.totalSqFt)} Sq. Ft.</span></div>
        <Out label="Commercial Value" v={r.commercial} />
        <Out label="Government Value" v={r.government} />
        <div className="rounded-xl bg-brand p-4 text-primary-foreground">
          <div className="text-xs opacity-80">Fair Market Value</div>
          <div className="text-2xl font-bold tabular-nums">{formatRs(r.fmv)}</div>
        </div>
        <Out label={`Distress Value (${s.distress}%)`} v={r.distress} />
      </div>}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1 text-sm"><div className="text-muted-foreground">{label}</div><div className="grid grid-cols-2 gap-2">{children}</div></div>;
}
function Out({ label, v }: { label: string; v: number }) {
  return <div className="flex justify-between rounded-xl border bg-background px-4 py-3"><span className="text-muted-foreground">{label}</span><span className="font-semibold tabular-nums">{formatRs(v)}</span></div>;
}
