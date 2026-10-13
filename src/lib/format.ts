/** Rs. X,XX,XXX.00 — Indian digit grouping, two decimals. */
export function formatRs(value: number): string {
  const neg = value < 0;
  const [int = "0", dec = "00"] = Math.abs(value).toFixed(2).split(".");
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3 : last3;
  return `${neg ? "-" : ""}Rs. ${grouped}.${dec}`;
}

/** Land areas & arithmetic results: 4-decimal precision. */
export function formatArea(value: number): string {
  return value.toFixed(4);
}
