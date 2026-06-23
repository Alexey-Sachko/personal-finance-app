// CSV parser + column mapper for statement import.
//
// Resilience requirement: a single unparseable row must NOT fail the whole
// import. We collect bad rows with reasons and keep going.

import type { TransactionType } from "./types";

/** Minimal RFC-4180-ish CSV parser: handles quotes, escaped quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  // Strip a leading BOM if present.
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\r") {
      // swallow; \n handles the line break
    } else {
      field += ch;
    }
  }

  // flush last field/row if the file didn't end with a newline
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // drop fully empty trailing rows
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

export interface CsvTable {
  headers: string[];
  rows: string[][];
}

/** Split parsed CSV into a header row and data rows. */
export function toTable(parsed: string[][]): CsvTable {
  if (parsed.length === 0) return { headers: [], rows: [] };
  const [headers, ...rows] = parsed;
  return { headers: headers.map((h) => h.trim()), rows };
}

/** Which source columns map to which transaction fields. Values are column indexes. */
export interface ColumnMapping {
  date: number;
  amount: number;
  /** Optional explicit type column; if absent, type is inferred from amount sign. */
  type?: number;
  note?: number;
}

export interface ParsedRow {
  rowIndex: number; // index within data rows (0-based)
  date: Date;
  amount: number;
  type: TransactionType;
  note: string | null;
}

export interface RowError {
  rowIndex: number;
  raw: string[];
  reason: string;
}

export interface MapResult {
  parsed: ParsedRow[];
  errors: RowError[];
}

/** Parse a date from common formats: ISO, DD.MM.YYYY, DD/MM/YYYY. */
export function parseDate(value: string): Date | null {
  const v = value.trim();
  if (!v) return null;

  // ISO yyyy-mm-dd (optionally with time)
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return isValid(d) ? d : null;
  }

  // dd.mm.yyyy or dd/mm/yyyy
  const dmy = /^(\d{1,2})[./](\d{1,2})[./](\d{2,4})/.exec(v);
  if (dmy) {
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    const d = new Date(year, Number(dmy[2]) - 1, Number(dmy[1]));
    return isValid(d) ? d : null;
  }

  return null;
}

function isValid(d: Date): boolean {
  return d instanceof Date && !Number.isNaN(d.getTime());
}

/** Parse an amount allowing thousands separators and comma decimals. */
export function parseAmount(value: string): number | null {
  let v = value.trim();
  if (!v) return null;

  const negative = /^-/.test(v) || /^\(.*\)$/.test(v);
  v = v.replace(/[()]/g, "");
  // strip currency symbols / spaces
  v = v.replace(/[^\d.,-]/g, "");

  // If both separators present, assume "." thousands and "," decimal (ru/eu style).
  if (v.includes(",") && v.includes(".")) {
    v = v.replace(/\./g, "").replace(",", ".");
  } else if (v.includes(",")) {
    v = v.replace(",", ".");
  }
  v = v.replace(/(?!^)-/g, "");

  // After stripping, require at least one digit — otherwise Number("") === 0.
  if (!/\d/.test(v)) return null;

  const n = Number(v);
  if (Number.isNaN(n)) return null;
  return negative ? -Math.abs(n) : n;
}

/**
 * Map data rows to transactions using the column mapping.
 * Bad rows are collected in `errors` instead of throwing.
 */
export function mapRows(rows: string[][], mapping: ColumnMapping): MapResult {
  const parsed: ParsedRow[] = [];
  const errors: RowError[] = [];

  rows.forEach((raw, rowIndex) => {
    const fail = (reason: string) => errors.push({ rowIndex, raw, reason });

    const rawDate = raw[mapping.date] ?? "";
    const date = parseDate(rawDate);
    if (!date) return fail(`Не удалось разобрать дату: "${rawDate}"`);

    const rawAmount = raw[mapping.amount] ?? "";
    const amount = parseAmount(rawAmount);
    if (amount === null) return fail(`Не удалось разобрать сумму: "${rawAmount}"`);
    if (amount === 0) return fail("Нулевая сумма");

    let type: TransactionType;
    if (mapping.type !== undefined) {
      const rawType = (raw[mapping.type] ?? "").trim().toLowerCase();
      if (["income", "доход", "+", "credit"].includes(rawType)) type = "income";
      else if (["expense", "расход", "-", "debit"].includes(rawType)) type = "expense";
      else return fail(`Неизвестный тип: "${raw[mapping.type]}"`);
    } else {
      // infer from sign
      type = amount < 0 ? "expense" : "income";
    }

    const note =
      mapping.note !== undefined ? (raw[mapping.note] ?? "").trim() || null : null;

    parsed.push({ rowIndex, date, amount: Math.abs(amount), type, note });
  });

  return { parsed, errors };
}

/** Heuristic: guess column mapping from header names. Returns partial mapping. */
export function guessMapping(headers: string[]): Partial<ColumnMapping> {
  const lower = headers.map((h) => h.toLowerCase());
  const find = (...needles: string[]) =>
    lower.findIndex((h) => needles.some((n) => h.includes(n)));

  const mapping: Partial<ColumnMapping> = {};
  const date = find("date", "дата", "число");
  if (date >= 0) mapping.date = date;
  const amount = find("amount", "sum", "сумма", "value");
  if (amount >= 0) mapping.amount = amount;
  const type = find("type", "тип");
  if (type >= 0) mapping.type = type;
  const note = find("note", "description", "назначение", "комментар", "заметк", "опис");
  if (note >= 0) mapping.note = note;

  return mapping;
}
