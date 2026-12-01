import { useState } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  UNITS, fromSqFt, formatBreakdown, parseCompound, rowSqFt, sumRows, toSqFt,
  type ArithRow, type CompoundSystem, type TeraiSystem, type UnitId,
} from "@/lib/land";
import { formatArea } from "@/lib/format";

const field = "tap w-full rounded-xl border bg-background px-3 placeholder:text-muted-foreground";
type Mode = "convert" | "combined" | "arithmetic";
const newRow = (): ArithRow => ({ sign: 1, kind: "unit", value: "", unit: "kattha" });

export function UnitSelect({ value, onChange }: { value: UnitId; onChange: (u: UnitId) => void }) {
  return (
    <select className={field} value={value} onChange={(e) => onChange(e.target.value as UnitId)}>
      {(["Terai", "Hilly", "Metric"] as const).map((g) => (
        <optgroup key={g} label={g}>
          {UNITS.filter((u) => u.group === g).map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

function Results({ sqft, terai }: { sqft: number; terai: TeraiSystem }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border bg-background p-3"><div className="text-xs text-muted-foreground">Terai (B-K-D-K)</div><div className="font-semibold">{formatBreakdown(sqft, "terai", terai)}</div></div>
        <div className="rounded-xl border bg-background p-3"><div className="text-xs text-muted-foreground">Hilly (R-A-P-D)</div><div className="font-semibold">{formatBreakdown(sqft, "hilly")}</div></div>
      </div>
      {(["Terai", "Hilly", "Metric"] as const).map((g) => (
        <div key={g}>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-verified">{g}</div>
          <div className="grid grid-cols-2 gap-2">
            {UNITS.filter((u) => u.group === g).map((u) => (
              <div key={u.id} className="flex justify-between rounded-xl border bg-background px-3 py-2 text-sm">
                <span className="text-muted-foreground">{u.label}</span>
                <span className="font-medium tabular-nums">{formatArea(fromSqFt(sqft, u.id, terai))}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Converter() {
  const [mode, setMode] = useState<Mode>("convert");
  const [terai, setTerai] = useState<TeraiSystem>("standard");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState<UnitId>("kattha");
  const [compound, setCompound] = useState("");
  const [compSys, setCompSys] = useState<CompoundSystem>("terai");
  const [rows, setRows] = useState<ArithRow[]>([newRow(), newRow()]);

  function reset() {
    setMode("convert"); setTerai("standard"); setValue(""); setUnit("kattha");
    setCompound(""); setCompSys("terai"); setRows([newRow(), newRow()]);
  }
  const upd = (i: number, p: Partial<ArithRow>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const single = Number(value);
  const compSqFt = parseCompound(compound, compSys, terai);
  const total = sumRows(rows, terai);

  return (
    <div className="mx-auto max-w-xl space-y-3 px-4 py-2">
      <div className="flex gap-2">
        <div className="relative grid flex-1 grid-cols-3 rounded-xl border bg-card p-1">
          <span aria-hidden className="nav-pill absolute inset-y-1 left-1 rounded-lg bg-primary" style={{ width: "calc((100% - 0.5rem) / 3)", transform: `translate3d(${["convert", "combined", "arithmetic"].indexOf(mode) * 100}%,0,0)` }} />
          {(["convert", "combined", "arithmetic"] as Mode[]).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`press tap relative z-10 rounded-lg text-sm font-medium capitalize transition-colors duration-300 ${mode === m ? "text-primary-foreground" : "text-muted-foreground"}`}>{m}</button>
          ))}
        </div>
        <button aria-label="Reset form" onClick={reset} className="press tap flex items-center justify-center rounded-xl border bg-card"><RotateCcw className="h-5 w-5" /></button>
      </div>

      <label className="flex items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2 text-sm">
        <span className="text-muted-foreground">Terai Kanwa</span>
        <select className="tap rounded-lg border bg-background px-2" value={terai} onChange={(e) => setTerai(e.target.value as TeraiSystem)}>
          <option value="standard">1 Dhur = 4 Kanwa</option>
          <option value="alternate">1 Dhur = 16 Kanwa</option>
        </select>
      </label>

      <div className="rounded-2xl border bg-card p-4">
        {mode === "convert" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <input className={field} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 2.5" />
              <UnitSelect value={unit} onChange={setUnit} />
            </div>
            {value.trim() !== "" && Number.isFinite(single) && <Results sqft={toSqFt(single, unit, terai)} terai={terai} />}
          </div>
        )}

        {mode === "combined" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <input className={field} value={compound} onChange={(e) => setCompound(e.target.value)} placeholder={compSys === "hilly" ? "e.g. 1-2-3-1" : "e.g. 2-5-10-2"} />
              <select className={field} value={compSys} onChange={(e) => setCompSys(e.target.value as CompoundSystem)}>
                <option value="terai">Terai B-K-D-K</option>
                <option value="hilly">Hilly R-A-P-D</option>
              </select>
            </div>
            {compound && compSqFt === null && <p className="text-sm text-destructive">Use up to four numbers separated by dashes.</p>}
            {compSqFt !== null && <Results sqft={compSqFt} terai={terai} />}
          </div>
        )}

        {mode === "arithmetic" && (
          <div className="space-y-3">
            {rows.map((r, i) => {
              const bad = rowSqFt(r, terai) === null;
              return (
                <div key={i} className="grid grid-cols-[44px_1fr_1fr_44px] gap-2">
                  <button onClick={() => upd(i, { sign: r.sign === 1 ? -1 : 1 })} className="press tap rounded-xl border bg-background text-lg font-bold text-verified">{r.sign === 1 ? "+" : "−"}</button>
                  <input className={`${field} ${bad ? "border-destructive" : ""}`} value={r.value} onChange={(e) => upd(i, { value: e.target.value })} placeholder={r.kind === "unit" ? "e.g. 3.5" : r.kind === "hilly" ? "e.g. 0-4-2-1" : "e.g. 0-1-10-2"} />
                  <select className={field} value={r.kind === "unit" ? r.unit : r.kind} onChange={(e) => {
                    const v = e.target.value;
                    if (v === "terai" || v === "hilly") upd(i, { kind: v }); else upd(i, { kind: "unit", unit: v as UnitId });
                  }}>
                    <optgroup label="Compound"><option value="terai">B-K-D-K</option><option value="hilly">R-A-P-D</option></optgroup>
                    {UNITS.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
                  </select>
                  <button aria-label="Remove row" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} disabled={rows.length <= 1} className="press tap flex items-center justify-center rounded-xl border bg-background text-muted-foreground disabled:opacity-40"><Trash2 className="h-4 w-4" /></button>
                </div>
              );
            })}
            <button onClick={() => setRows((r) => [...r, newRow()])} className="press tap flex w-full items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-medium"><Plus className="h-4 w-4" />Add row</button>
            {total !== 0 && <>
            <div className="rounded-xl bg-brand p-4 text-primary-foreground">
              <div className="text-xs opacity-80">Grand total</div>
              <div className="text-2xl font-bold tabular-nums">{formatArea(total)} Sq. Ft.</div>
            </div>
            <Results sqft={total} terai={terai} />
            </>}
          </div>
        )}
      </div>
    </div>
  );
}
