// All conversions go through square feet.
export type TeraiSystem = "standard" | "alternate";
export type UnitId =
  | "bigha" | "kattha" | "dhur" | "kanwa"
  | "ropani" | "aana" | "paisa" | "daam"
  | "sqft" | "sqm" | "hectare" | "acre";

export const SQM_PER_SQFT = 0.09290304;

export function unitSqFt(unit: UnitId, terai: TeraiSystem = "standard"): number {
  switch (unit) {
    case "bigha": return 72900;
    case "kattha": return 3645;
    case "dhur": return 182.25;
    case "kanwa": return terai === "standard" ? 45.5625 : 11.390625;
    case "ropani": return 5476;
    case "aana": return 342.25;
    case "paisa": return 85.5625;
    case "daam": return 21.390625;
    case "sqft": return 1;
    case "sqm": return 1 / SQM_PER_SQFT;
    case "hectare": return 10000 / SQM_PER_SQFT;
    case "acre": return 43560;
  }
}

export const UNITS: { id: UnitId; label: string; group: "Terai" | "Hilly" | "Metric" }[] = [
  { id: "bigha", label: "Bigha", group: "Terai" },
  { id: "kattha", label: "Kattha", group: "Terai" },
  { id: "dhur", label: "Dhur", group: "Terai" },
  { id: "kanwa", label: "Kanwa", group: "Terai" },
  { id: "ropani", label: "Ropani", group: "Hilly" },
  { id: "aana", label: "Aana", group: "Hilly" },
  { id: "paisa", label: "Paisa", group: "Hilly" },
  { id: "daam", label: "Daam", group: "Hilly" },
  { id: "sqft", label: "Sq. Ft.", group: "Metric" },
  { id: "sqm", label: "Sq. M.", group: "Metric" },
  { id: "hectare", label: "Hectare", group: "Metric" },
  { id: "acre", label: "Acre", group: "Metric" },
];

export const toSqFt = (v: number, u: UnitId, t: TeraiSystem = "standard") => v * unitSqFt(u, t);
export const fromSqFt = (sqft: number, u: UnitId, t: TeraiSystem = "standard") => sqft / unitSqFt(u, t);

const TERAI: UnitId[] = ["bigha", "kattha", "dhur", "kanwa"];
const HILLY: UnitId[] = ["ropani", "aana", "paisa", "daam"];
export type CompoundSystem = "terai" | "hilly";

/** Parse "B-K-D-K" or "R-A-P-D" (missing trailing parts = 0). Returns null if invalid. */
export function parseCompound(s: string, sys: CompoundSystem, t: TeraiSystem = "standard"): number | null {
  const parts = s.trim().split(/[-\s]+/).filter(Boolean);
  if (parts.length === 0 || parts.length > 4) return null;
  const units = sys === "terai" ? TERAI : HILLY;
  let total = 0;
  for (let i = 0; i < parts.length; i++) {
    const n = Number(parts[i]);
    if (!Number.isFinite(n) || n < 0) return null;
    total += toSqFt(n, units[i]!, t);
  }
  return total;
}

/** Break sq. ft. into whole larger units with a decimal remainder in the smallest unit. */
export function breakdown(sqft: number, sys: CompoundSystem, t: TeraiSystem = "standard"): number[] {
  const units = sys === "terai" ? TERAI : HILLY;
  let rest = Math.abs(sqft);
  const out: number[] = [];
  units.forEach((u, i) => {
    const size = unitSqFt(u, t);
    if (i === units.length - 1) out.push(rest / size);
    else {
      const whole = Math.floor(rest / size + 1e-9);
      out.push(whole);
      rest = Math.max(0, rest - whole * size);
    }
  });
  const lastMax = sys === "terai" ? (t === "standard" ? 4 : 16) : 4;
  const bases = sys === "terai" ? [Infinity, 20, 20, lastMax] : [Infinity, 16, 4, lastMax];
  if (Math.round(out[3]! * 10000) / 10000 >= bases[3]!) {
    out[3] = 0;
    for (let i = 2; i >= 0; i--) {
      out[i] = out[i]! + 1;
      if (out[i]! >= bases[i]!) out[i] = 0;
      else break;
    }
  }
  return out;
}

export function formatBreakdown(sqft: number, sys: CompoundSystem, t: TeraiSystem = "standard"): string {
  const b = breakdown(sqft, sys, t);
  const sign = sqft < -1e-9 ? "-" : "";
  return sign + b.map((n, i) => {
    if (i !== b.length - 1) return String(n);
    const rounded = Math.round(n * 10000) / 10000;
    return Math.abs(rounded - Math.round(rounded)) < 1e-4 ? String(Math.round(rounded)) : String(rounded);
  }).join("-");
}

export type ArithRow = { sign: 1 | -1; kind: "unit" | CompoundSystem; value: string; unit: UnitId };

export function rowSqFt(r: ArithRow, t: TeraiSystem = "standard"): number | null {
  const trimmed = r.value.trim();
  if (trimmed === "") return 0;
  if (r.kind === "unit") {
    if (trimmed.includes("-")) {
      const sys: CompoundSystem = HILLY.includes(r.unit) ? "hilly" : "terai";
      return parseCompound(trimmed, sys, t);
    }
    const n = Number(trimmed);
    return Number.isFinite(n) ? toSqFt(n, r.unit, t) : null;
  }
  return parseCompound(trimmed, r.kind, t);
}

export function sumRows(rows: ArithRow[], t: TeraiSystem = "standard"): number {
  const sum = rows.reduce((acc, r) => acc + r.sign * (rowSqFt(r, t) ?? 0), 0);
  return Math.abs(sum) < 1e-9 ? 0 : sum;
}

// ---------- Valuation ----------
export type ValuationInput = {
  area: number; areaUnit: UnitId;
  govRate: number; govUnit: UnitId;
  marketRate: number; marketUnit: UnitId;
  govShare: number; // 0-100, market share = 100 - govShare
  distressPct: number; // e.g. 85
  terai?: TeraiSystem;
};

export function valuate(i: ValuationInput) {
  const t = i.terai ?? "standard";
  const totalSqFt = toSqFt(i.area, i.areaUnit, t);
  const commercial = totalSqFt * (i.marketRate / unitSqFt(i.marketUnit, t));
  const government = totalSqFt * (i.govRate / unitSqFt(i.govUnit, t));
  const fmv = government * (i.govShare / 100) + commercial * ((100 - i.govShare) / 100);
  const distress = fmv * (i.distressPct / 100);
  return { totalSqFt, commercial, government, fmv, distress };
}
