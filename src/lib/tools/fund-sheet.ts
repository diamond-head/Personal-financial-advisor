import type { FundAssetClass, FundHolding, FundPlanKind } from "../types";

/** About 2 MB. Larger files are rejected before a holding is invented. */
export const FUND_SHEET_MAX_BYTES = 2 * 1024 * 1024;

export const FUND_SHEET_COLUMNS_ERROR =
  "This sheet needs a scheme name column and either an invested amount or a current value.";

export const FUND_SHEET_EMPTY_ERROR =
  "Nothing usable was found, so add a scheme name and an invested amount or a current value.";

export const FUND_SHEET_TOO_BIG_ERROR =
  "This file is over 2 MB, so export a smaller sheet that keeps the scheme name and the invested or current value.";

export const FUND_SHEET_UNREADABLE_ERROR =
  "This file could not be read, so export it again as .csv or .xlsx and include the header row.";

export type FundSheetSuccess = {
  ok: true;
  holdings: FundHolding[];
  skippedRows: number;
};

export type FundSheetFailure = {
  ok: false;
  error: string;
};

export type FundSheetResult = FundSheetSuccess | FundSheetFailure;

type ColumnField =
  | "scheme"
  | "folio"
  | "category"
  | "plan"
  | "units"
  | "nav"
  | "invested"
  | "currentValue"
  | "gain"
  | "absoluteReturn"
  | "cagr"
  | "startDate"
  | "sip"
  | "expense"
  | "exitLoad";

const HEADER_FIELDS: { field: ColumnField; aliases: string[]; block: string[] }[] = [
  {
    field: "scheme",
    aliases: [
      "scheme name",
      "fund name",
      "name of the fund",
      "name of scheme",
      "scheme description",
      "mutual fund",
      "scheme",
      "fund",
    ],
    block: ["category", "type", "class", "code", "plan", "option", "house", "manager", "rating", "amc"],
  },
  {
    field: "folio",
    aliases: ["folio number", "folio no", "folio"],
    block: [],
  },
  {
    field: "category",
    aliases: [
      "asset class",
      "scheme category",
      "fund category",
      "asset class name",
      "category",
      "scheme type",
      "fund type",
      "asset type",
    ],
    block: [],
  },
  {
    field: "plan",
    aliases: ["plan option", "plan type", "scheme plan", "plan", "option"],
    block: [],
  },
  {
    field: "units",
    aliases: [
      "closing balance units",
      "closing units",
      "balance units",
      "unit balance",
      "number of units",
      "no of units",
      "units",
    ],
    block: ["nav"],
  },
  {
    field: "nav",
    aliases: ["current nav", "nav"],
    block: ["date"],
  },
  {
    field: "currentValue",
    aliases: ["current market value", "market value", "current value", "present value", "valuation"],
    block: ["nav", "face", "purchase", "cost", "invested"],
  },
  {
    field: "invested",
    aliases: [
      "amount invested",
      "invested amount",
      "invested value",
      "total invested",
      "investment amount",
      "purchase value",
      "purchase amount",
      "cost value",
      "total cost",
      "invested",
      "cost",
    ],
    block: ["ratio", "inflation"],
  },
  {
    field: "gain",
    aliases: ["unrealised gain", "unrealized gain", "gain loss", "profit loss", "gain"],
    block: ["percent", "percentage", "absolute"],
  },
  {
    field: "cagr",
    aliases: ["annualised return", "annualized return", "ann return", "cagr", "xirr"],
    block: [],
  },
  {
    field: "absoluteReturn",
    aliases: ["absolute return", "abs return", "return"],
    block: ["annualised", "annualized", "cagr", "xirr", "ann"],
  },
  {
    field: "startDate",
    aliases: [
      "first investment date",
      "date of purchase",
      "purchase date",
      "start date",
      "investment date",
      "allotment date",
      "inception date",
      "date",
    ],
    block: ["nav", "sip", "valuation", "report", "navdate"],
  },
  {
    field: "sip",
    aliases: ["sip amount", "monthly sip", "sip instalment", "sip installment", "sip"],
    block: ["date", "start", "status", "flag"],
  },
  {
    field: "expense",
    aliases: ["total expense ratio", "expense ratio", "ter", "expense"],
    block: [],
  },
  {
    field: "exitLoad",
    aliases: ["exit load percent", "exit load"],
    block: [],
  },
];

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const SAMPLE_HEADER = [
  "Scheme name",
  "Folio",
  "Category",
  "Plan",
  "Units",
  "NAV",
  "Invested",
  "Current value",
  "Gain",
  "Absolute return",
  "XIRR",
  "Start date",
  "SIP amount",
  "Expense ratio",
  "Exit load",
];

/** A realistic Indian household book. Figures are a teaching example, not a live NAV. */
const SAMPLE_ROWS: string[][] = [
  ["UTI Nifty 50 Index Fund", "10458231", "Equity - Index", "Direct Growth", "1600", "151.25", "180000", "242000", "62000", "34.44", "", "2021-06-15", "8000", "0.20", ""],
  ["Parag Parikh Flexi Cap Fund", "10458232", "Equity - Flexi Cap", "Regular Growth", "2100", "94.29", "150000", "198000", "48000", "32.00", "", "2020-01-20", "5000", "1.72", ""],
  ["HDFC Mid-Cap Opportunities Fund", "10458233", "Equity - Mid Cap", "Direct Growth", "450", "202.22", "80000", "91000", "11000", "13.75", "", "2022-03-01", "", "0.78", ""],
  ["Nippon India Small Cap Fund", "10458234", "Equity - Small Cap", "Direct Growth", "380", "189.47", "60000", "72000", "12000", "20.00", "", "2023-08-10", "", "0.68", ""],
  ["ICICI Prudential Technology Fund", "10458235", "Equity - Sector", "Direct Growth", "180", "200", "40000", "36000", "-4000", "-10.00", "", "2026-03-02", "", "0.95", "1"],
  ["Mirae Asset Large Cap Fund", "10458236", "Equity - Large Cap", "Direct Growth", "900", "112.22", "110000", "101000", "-9000", "-8.18", "", "2022-09-12", "", "0.55", ""],
  ["Axis ELSS Tax Saver Fund", "10458237", "ELSS", "Direct Growth", "520", "90.38", "45000", "47000", "2000", "4.44", "", "2024-12-01", "3000", "0.70", ""],
  ["HDFC Balanced Advantage Fund", "10458238", "Hybrid - Balanced Advantage", "Regular Growth", "160", "475", "70000", "76000", "6000", "8.57", "", "2023-02-14", "", "1.55", "1"],
  ["SBI Gold Fund", "10458239", "Gold", "Direct Growth", "2400", "28.33", "50000", "68000", "18000", "36.00", "", "2020-08-01", "", "0.45", ""],
  ["ICICI Prudential Short Term Fund", "10458240", "Debt - Short Duration", "Direct Growth", "2800", "45.71", "120000", "128000", "8000", "6.67", "", "2024-05-01", "4000", "0.42", ""],
  ["Nippon India Liquid Fund", "10458241", "Debt - Liquid", "Direct Growth", "10", "3600", "35000", "36000", "1000", "2.86", "", "2025-06-01", "", "0.20", ""],
];

export function sampleFundSheetCsv(): string {
  return [...[SAMPLE_HEADER], ...SAMPLE_ROWS].map((row) => row.map(csvEscape).join(",")).join("\n") + "\n";
}

export function parseFundSheet(text: string, byteLength?: number): FundSheetResult {
  const bytes = byteLength ?? new TextEncoder().encode(text).byteLength;
  if (bytes > FUND_SHEET_MAX_BYTES) return { ok: false, error: FUND_SHEET_TOO_BIG_ERROR };
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Paste the header row and the holdings, with a scheme name and an invested amount or a current value.",
    };
  }
  return parseFundMatrix(parseDelimited(trimmed));
}

export async function parseFundWorkbook(data: ArrayBuffer | Uint8Array): Promise<FundSheetResult> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.byteLength > FUND_SHEET_MAX_BYTES) return { ok: false, error: FUND_SHEET_TOO_BIG_ERROR };
  try {
    const loaded = await import("xlsx");
    return parseFundWorkbookBytes(workbookApi(loaded), bytes);
  } catch {
    return { ok: false, error: FUND_SHEET_UNREADABLE_ERROR };
  }
}

export function parseFundWorkbookBytes(XLSX: WorkbookModule, data: ArrayBuffer | Uint8Array): FundSheetResult {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.byteLength > FUND_SHEET_MAX_BYTES) return { ok: false, error: FUND_SHEET_TOO_BIG_ERROR };
  const workbook = XLSX.read(bytes, { type: "array", cellDates: true });
  let last: FundSheetResult = { ok: false, error: FUND_SHEET_COLUMNS_ERROR };
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    if (!sheet) continue;
    const parsed = parseFundMatrix(sheetToMatrix(XLSX, sheet));
    if (parsed.ok) return parsed;
    last = parsed;
  }
  return last;
}

export function parseFundMatrix(rows: string[][]): FundSheetResult {
  const headerIndex = findHeaderRow(rows);
  if (headerIndex < 0) return { ok: false, error: FUND_SHEET_COLUMNS_ERROR };
  const columns = mapHeaders(rows[headerIndex] ?? []);
  if (columns.scheme === undefined || !hasAmountColumn(columns)) {
    return { ok: false, error: FUND_SHEET_COLUMNS_ERROR };
  }

  const holdings: FundHolding[] = [];
  let skippedRows = 0;
  for (let index = headerIndex + 1; index < rows.length; index += 1) {
    const row = rows[index] ?? [];
    if (isBlankRow(row)) continue;
    const holding = rowToHolding(row, columns, holdings.length + 1);
    if (!holding) {
      skippedRows += 1;
      continue;
    }
    holdings.push(holding);
  }

  if (holdings.length === 0) return { ok: false, error: FUND_SHEET_EMPTY_ERROR };
  return { ok: true, holdings, skippedRows };
}

function hasAmountColumn(columns: Partial<Record<ColumnField, number>>): boolean {
  return (
    columns.invested !== undefined ||
    columns.currentValue !== undefined ||
    (columns.units !== undefined && columns.nav !== undefined)
  );
}

function findHeaderRow(rows: string[][]): number {
  const limit = Math.min(rows.length, 30);
  for (let index = 0; index < limit; index += 1) {
    const columns = mapHeaders(rows[index] ?? []);
    if (columns.scheme !== undefined && hasAmountColumn(columns)) return index;
  }
  return -1;
}

function mapHeaders(headers: string[]): Partial<Record<ColumnField, number>> {
  const keys = headers.map(headerKey);
  const used = new Set<number>();
  const mapped: Partial<Record<ColumnField, number>> = {};
  for (const field of HEADER_FIELDS) {
    const index = matchField(keys, field.aliases, field.block, used);
    if (index === null) continue;
    used.add(index);
    mapped[field.field] = index;
  }
  return mapped;
}

function matchField(keys: string[], aliases: string[], block: string[], used: Set<number>): number | null {
  const ordered = [...aliases].sort((a, b) => b.length - a.length);
  for (const alias of ordered) {
    for (let index = 0; index < keys.length; index += 1) {
      if (!used.has(index) && keys[index] === alias) return index;
    }
  }
  for (const alias of ordered) {
    for (let index = 0; index < keys.length; index += 1) {
      if (used.has(index)) continue;
      const key = keys[index] ?? "";
      if (!containsPhrase(key, alias)) continue;
      if (hasBlockedWord(key, alias, block)) continue;
      return index;
    }
  }
  return null;
}

function headerKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/%/g, " percent ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function containsPhrase(key: string, alias: string): boolean {
  return ` ${key} `.includes(` ${alias} `);
}

function hasBlockedWord(key: string, alias: string, block: string[]): boolean {
  if (block.length === 0) return false;
  const aliasWords = new Set(alias.split(" "));
  return key.split(" ").some((word) => !aliasWords.has(word) && block.includes(word));
}

function rowToHolding(
  row: string[],
  columns: Partial<Record<ColumnField, number>>,
  sequence: number,
): FundHolding | null {
  const scheme = collapse(cell(row, columns.scheme));
  if (!scheme || /^(total|totals|grand total|sub total|subtotal)$/i.test(scheme)) return null;

  let invested = readPositiveMoney(cell(row, columns.invested));
  let currentValue = readPositiveMoney(cell(row, columns.currentValue));
  let gain = readNumber(cell(row, columns.gain));
  const units = readPositiveMoney(cell(row, columns.units));
  const nav = readPositiveMoney(cell(row, columns.nav));

  if (currentValue === null && units !== null && nav !== null) {
    currentValue = roundMoney(units * nav);
  }
  if (invested === null && currentValue !== null && gain !== null) {
    const derived = currentValue - gain;
    if (derived > 0) invested = roundMoney(derived);
  }
  if (currentValue === null && invested !== null && gain !== null) {
    const derived = invested + gain;
    if (derived > 0) currentValue = roundMoney(derived);
  }
  if (invested !== null && currentValue !== null) {
    gain = roundMoney(currentValue - invested);
  }
  if (invested === null && currentValue === null) return null;

  const categoryLabel = collapse(cell(row, columns.category)) || null;
  const planLabel = collapse(cell(row, columns.plan)) || null;
  const classified = classifyFund(scheme, categoryLabel);
  const plan = readPlan(planLabel ?? "", scheme);
  const folio = collapse(cell(row, columns.folio)) || null;
  const startDate = parseSheetDate(cell(row, columns.startDate));
  const sipAmount = readPositiveMoney(cell(row, columns.sip));
  const expenseRatioPercent = readNumber(cell(row, columns.expense));
  const exitLoad = readExitLoad(cell(row, columns.exitLoad));
  const absoluteFromSheet = readNumber(cell(row, columns.absoluteReturn));
  const absoluteReturnPercent =
    invested !== null && invested > 0 && gain !== null ? (gain / invested) * 100 : absoluteFromSheet;

  return {
    id: `sheet-${sequence}`,
    scheme,
    folio,
    category: classified.category,
    categoryLabel,
    plan: plan.plan,
    planLabel,
    option: plan.option,
    units,
    nav,
    invested,
    currentValue,
    gain,
    absoluteReturnPercent,
    cagrPercent: readNumber(cell(row, columns.cagr)),
    startDate,
    sipAmount,
    expenseRatioPercent,
    exitLoad,
    ...classified.flags,
  };
}

function classifyFund(
  scheme: string,
  categoryLabel: string | null,
): {
  category: FundAssetClass;
  flags: Pick<FundHolding, "elss" | "smallCap" | "sector" | "indexFund" | "liquid" | "hybridEquity">;
} {
  const blob = `${scheme} ${categoryLabel ?? ""}`.toLowerCase();
  const elss = /\belss\b|tax[-\s]?saver/.test(blob);
  const smallCap = /small[-\s]?cap/.test(blob);
  const gold = /\bgold\b|\bsilver\b/.test(blob);
  const liquid = /\bliquid\b|\bovernight\b/.test(blob);
  const indexFund = /\bindex\b|\bnifty\b|\bsensex\b/.test(blob) && !gold;
  const sector =
    /\bsector\b|\bthematic\b|\btechnology\b|\bpharma\b|\bhealthcare\b|\binfrastructure\b|\binfra\b|\bfmcg\b|\bconsumption\b/.test(
      blob,
    ) &&
    !gold &&
    !liquid;
  const arbitrage = /\barbitrage\b/.test(blob);
  const conservativeHybrid = /conservative hybrid|hybrid debt|debt hybrid/.test(blob);
  const hybridish = /hybrid|balanced advantage|balanced fund|equity savings|dynamic asset|multi[-\s]?asset/.test(blob);
  const debtish = /debt|gilt|\bbond\b|money market|duration|credit risk|corporate bond|floater|liquid|overnight|ultra short/.test(
    blob,
  );
  const equityish =
    elss ||
    smallCap ||
    indexFund ||
    /equity|large[-\s]?cap|mid[-\s]?cap|flexi|multi[-\s]?cap|focused|bluechip|blue chip|value fund/.test(blob);

  let category: FundAssetClass = "other";
  if (categoryLabel) {
    const label = categoryLabel.toLowerCase();
    if (/gold|silver/.test(label)) category = "gold";
    else if (/hybrid|balanced/.test(label)) category = "hybrid";
    else if (/debt|liquid|overnight|gilt/.test(label)) category = "debt";
    else if (/equity|elss|index|cap|sector|tax/.test(label)) category = "equity";
  }
  if (category === "other") {
    if (gold) category = "gold";
    else if (hybridish && !elss) category = "hybrid";
    else if (liquid || (debtish && !equityish)) category = "debt";
    else if (equityish || sector) category = "equity";
    else if (debtish) category = "debt";
  }

  return {
    category,
    flags: {
      elss,
      smallCap: smallCap && category === "equity",
      sector: sector && category === "equity" && !indexFund && !elss,
      indexFund: indexFund && category === "equity" && !elss,
      liquid: liquid && category === "debt",
      hybridEquity: category === "hybrid" && !conservativeHybrid && !arbitrage,
    },
  };
}

function readPlan(planCell: string, scheme: string): { plan: FundPlanKind; option: "growth" | "idcw" | null } {
  const cellText = planCell.toLowerCase();
  const name = scheme.toLowerCase();
  const fromCell = cellText.includes("regular") ? "regular" : cellText.includes("direct") ? "direct" : null;
  const fromName = name.includes("regular") ? "regular" : name.includes("direct") ? "direct" : null;
  const blob = `${cellText} ${name}`;
  const option = /\bidcw\b|\bdividend\b/.test(blob) ? "idcw" : /\bgrowth\b/.test(blob) ? "growth" : null;
  return { plan: fromCell ?? fromName ?? "unknown", option };
}

export function parseSheetDate(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const serial = Number(text);
    if (serial > 20000 && serial < 80000) return excelSerialToIso(serial);
  }
  let match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) return validIso(Number(match[1]), Number(match[2]), Number(match[3]));
  match = /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/.exec(text);
  if (match) {
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = Number(match[3]);
    if (first > 12) return validIso(year, second, first);
    if (second > 12) return validIso(year, first, second);
    return validIso(year, second, first);
  }
  match = /^(\d{1,2})[/\- ]([A-Za-z]{3,})[/\- ,]+(\d{4})$/.exec(text);
  if (match) {
    const month = MONTHS[match[2].slice(0, 3).toLowerCase()];
    if (!month) return null;
    return validIso(Number(match[3]), month, Number(match[1]));
  }
  match = /^([A-Za-z]{3,})\s+(\d{1,2}),?\s+(\d{4})$/.exec(text);
  if (match) {
    const month = MONTHS[match[1].slice(0, 3).toLowerCase()];
    if (!month) return null;
    return validIso(Number(match[3]), month, Number(match[2]));
  }
  return null;
}

export function parseSheetNumber(raw: string): number | null {
  let text = raw.trim();
  if (!text) return null;
  if (/^(na|n\/a|n\.a\.?|nil|null|none|pending|-+|—|–)$/i.test(text)) return null;
  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  text = text.replace(/₹/g, "").replace(/\brs\.?\b/gi, "").replace(/\binr\b/gi, "").replace(/,/g, "").replace(/\s/g, "");
  if (text.endsWith("%")) text = text.slice(0, -1);
  if (text.startsWith("+")) text = text.slice(1);
  if (text.startsWith("-")) {
    negative = true;
    text = text.slice(1);
  }
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

function readNumber(raw: string): number | null {
  const value = parseSheetNumber(raw);
  return value === null ? null : value;
}

function readPositiveMoney(raw: string): number | null {
  const value = parseSheetNumber(raw);
  if (value === null || value <= 0) return null;
  return value;
}

function readExitLoad(raw: string): string | null {
  const text = raw.trim();
  if (!text || /^(na|n\/a|nil|none|no|0|0%|-|—)$/i.test(text)) return null;
  const numeric = parseSheetNumber(text);
  if (numeric !== null) {
    if (numeric === 0) return null;
    return `${numeric}%`;
  }
  return text;
}

function excelSerialToIso(serial: number): string | null {
  const utc = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000;
  const date = new Date(utc);
  return validIso(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function validIso(year: number, month: number, day: number): string | null {
  if (year < 1980 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseDelimited(text: string): string[][] {
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === delimiter) {
      row.push(field);
      field = "";
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && next === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }
    field += char;
  }
  row.push(field);
  if (row.some((item) => item.trim() !== "")) rows.push(row);
  return rows;
}

function detectDelimiter(text: string): "," | "\t" | ";" {
  const sample = text.split(/\r?\n/).find((line) => line.trim()) ?? "";
  const counts = { ",": 0, "\t": 0, ";": 0 };
  let inQuotes = false;
  for (const char of sample) {
    if (char === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (char === "," || char === "\t" || char === ";")) counts[char] += 1;
  }
  if (counts["\t"] >= counts[","] && counts["\t"] >= counts[";"] && counts["\t"] > 0) return "\t";
  if (counts[";"] > counts[","]) return ";";
  return ",";
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function cell(row: string[], index: number | undefined): string {
  if (index === undefined) return "";
  return row[index] ?? "";
}

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function isBlankRow(row: string[]): boolean {
  return row.every((item) => item.trim() === "");
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

type WorkbookModule = typeof import("xlsx");

function workbookApi(loaded: WorkbookModule): WorkbookModule {
  if (typeof loaded.read === "function") return loaded;
  const fallback = (loaded as { default?: WorkbookModule }).default;
  if (fallback && typeof fallback.read === "function") return fallback;
  return loaded;
}

function sheetToMatrix(XLSX: WorkbookModule, sheet: import("xlsx").WorkSheet): string[][] {
  const ref = sheet["!ref"];
  if (!ref) return [];
  const range = XLSX.utils.decode_range(ref);
  const rows: string[][] = [];
  for (let rowIndex = range.s.r; rowIndex <= range.e.r; rowIndex += 1) {
    const row: string[] = [];
    for (let column = range.s.c; column <= range.e.c; column += 1) {
      const cellObject = sheet[XLSX.utils.encode_cell({ r: rowIndex, c: column })] as import("xlsx").CellObject | undefined;
      row.push(cellObject ? formatCell(XLSX, cellObject) : "");
    }
    rows.push(row);
  }
  return rows;
}

function formatCell(XLSX: WorkbookModule, cellObject: import("xlsx").CellObject): string {
  if (cellObject.t === "d" && cellObject.v instanceof Date && !Number.isNaN(cellObject.v.getTime())) {
    return (
      validIso(cellObject.v.getFullYear(), cellObject.v.getMonth() + 1, cellObject.v.getDate()) ??
      String(cellObject.w ?? cellObject.v)
    );
  }
  if (cellObject.t === "n" && typeof cellObject.v === "number" && looksLikeDateFormat(cellObject.z)) {
    const parsed = XLSX.SSF.parse_date_code(cellObject.v);
    if (parsed) {
      const iso = validIso(parsed.y, parsed.m, parsed.d);
      if (iso) return iso;
    }
  }
  if (typeof cellObject.w === "string" && cellObject.w.trim()) return cellObject.w;
  if (cellObject.v === undefined || cellObject.v === null) return "";
  return String(cellObject.v);
}

function looksLikeDateFormat(format: string | number | undefined): boolean {
  if (!format) return false;
  const token = String(format).toLowerCase();
  if (token.includes("h") || token.includes("ss")) return false;
  return token.includes("y") && (token.includes("d") || token.includes("m"));
}
