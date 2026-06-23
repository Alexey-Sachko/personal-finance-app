import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** App-wide single currency (cloud-readiness assumption: one currency for the whole app). */
export const APP_CURRENCY = "RUB";

export function formatMoney(amount: number, currency: string = APP_CURRENCY): string {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Current month in YYYY-MM (local time). */
export function currentMonth(d: Date = new Date()): string {
  return monthKey(d);
}

/** YYYY-MM key for a date, in local time. */
export function monthKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/** Human-readable month label, e.g. "июнь 2026". */
export function monthLabel(month: string): string {
  const [year, m] = month.split("-").map(Number);
  const d = new Date(year, m - 1, 1);
  return new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(d);
}
