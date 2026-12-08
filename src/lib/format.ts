export function roundRupee(amount: number): number {
  return Math.round(amount);
}

export function formatINR(amount: number, digits = 0): string {
  if (!Number.isFinite(amount)) return "—";
  const sign = amount < 0 ? "−" : "";
  const formatted = Math.abs(amount).toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${sign}₹${formatted}`;
}

export function formatPercentFromRatio(ratio: number, digits = 2): string {
  if (!Number.isFinite(ratio)) return "—";
  return `${(ratio * 100).toFixed(digits)}%`;
}

export function formatPercentPoints(percent: number, digits = 2): string {
  if (!Number.isFinite(percent)) return "—";
  return `${percent.toFixed(digits)}%`;
}

export function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === "+") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
