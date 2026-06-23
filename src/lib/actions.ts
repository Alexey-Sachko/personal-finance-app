"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "./prisma";
import {
  accountSchema,
  budgetSchema,
  categorySchema,
  transactionSchema,
} from "./schemas";
import { csvRowSchema } from "./schemas";

// Mutations go through server actions with zod validation. On success we
// revalidate the affected pages. Errors are returned as a typed result so the
// UI can show a friendly message instead of crashing.

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

function fail(error: string, fieldErrors?: Record<string, string[]>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/budgets");
}

// ---- Accounts -------------------------------------------------------------

export async function createAccount(raw: unknown): Promise<ActionResult> {
  const parsed = accountSchema.safeParse(raw);
  if (!parsed.success) return fail("Проверьте поля формы", parsed.error.flatten().fieldErrors);
  try {
    await prisma.account.create({ data: parsed.data });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось создать счёт: " + message(e));
  }
}

export async function updateAccount(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = accountSchema.safeParse(raw);
  if (!parsed.success) return fail("Проверьте поля формы", parsed.error.flatten().fieldErrors);
  try {
    await prisma.account.update({ where: { id }, data: parsed.data });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось обновить счёт: " + message(e));
  }
}

export async function deleteAccount(id: string): Promise<ActionResult> {
  try {
    await prisma.account.delete({ where: { id } });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось удалить счёт: " + message(e));
  }
}

// ---- Categories -----------------------------------------------------------

export async function createCategory(raw: unknown): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(raw);
  if (!parsed.success) return fail("Проверьте поля формы", parsed.error.flatten().fieldErrors);
  try {
    await prisma.category.create({ data: parsed.data });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось создать категорию: " + message(e));
  }
}

export async function updateCategory(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(raw);
  if (!parsed.success) return fail("Проверьте поля формы", parsed.error.flatten().fieldErrors);
  try {
    await prisma.category.update({ where: { id }, data: parsed.data });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось обновить категорию: " + message(e));
  }
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    await prisma.category.delete({ where: { id } });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось удалить категорию: " + message(e));
  }
}

// ---- Transactions ---------------------------------------------------------

export async function createTransaction(raw: unknown): Promise<ActionResult> {
  const parsed = transactionSchema.safeParse(raw);
  if (!parsed.success) return fail("Проверьте поля формы", parsed.error.flatten().fieldErrors);
  try {
    await prisma.transaction.create({ data: parsed.data });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось создать транзакцию: " + message(e));
  }
}

export async function updateTransaction(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = transactionSchema.safeParse(raw);
  if (!parsed.success) return fail("Проверьте поля формы", parsed.error.flatten().fieldErrors);
  try {
    await prisma.transaction.update({ where: { id }, data: parsed.data });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось обновить транзакцию: " + message(e));
  }
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  try {
    await prisma.transaction.delete({ where: { id } });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось удалить транзакцию: " + message(e));
  }
}

// ---- Budgets --------------------------------------------------------------

export async function upsertBudget(raw: unknown): Promise<ActionResult> {
  const parsed = budgetSchema.safeParse(raw);
  if (!parsed.success) return fail("Проверьте поля формы", parsed.error.flatten().fieldErrors);
  const { categoryId, month, limitAmount } = parsed.data;
  try {
    await prisma.budget.upsert({
      where: { categoryId_month: { categoryId, month } },
      create: { categoryId, month, limitAmount },
      update: { limitAmount },
    });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось сохранить бюджет: " + message(e));
  }
}

export async function deleteBudget(id: string): Promise<ActionResult> {
  try {
    await prisma.budget.delete({ where: { id } });
    revalidateAll();
    return { ok: true, data: undefined };
  } catch (e) {
    return fail("Не удалось удалить бюджет: " + message(e));
  }
}

// ---- CSV import -----------------------------------------------------------

export interface CsvImportRow {
  date: string; // ISO
  amount: number;
  type: "income" | "expense";
  note?: string | null;
}

/** Persist the previewed/mapped rows for a chosen account+category. */
export async function importTransactions(
  accountId: string,
  categoryId: string,
  rows: CsvImportRow[]
): Promise<ActionResult<{ inserted: number }>> {
  if (!accountId) return fail("Выберите счёт для импорта");
  if (!categoryId) return fail("Выберите категорию для импорта");

  const data: {
    date: Date;
    amount: number;
    type: "income" | "expense";
    accountId: string;
    categoryId: string;
    note: string | null;
  }[] = [];

  for (const row of rows) {
    const parsed = csvRowSchema.safeParse(row);
    if (!parsed.success) continue; // skip anything that slipped through
    data.push({
      date: parsed.data.date,
      amount: parsed.data.amount,
      type: parsed.data.type,
      accountId,
      categoryId,
      note: parsed.data.note ?? null,
    });
  }

  if (data.length === 0) return fail("Нет корректных строк для импорта");

  try {
    const result = await prisma.transaction.createMany({ data });
    revalidateAll();
    return { ok: true, data: { inserted: result.count } };
  } catch (e) {
    return fail("Не удалось импортировать транзакции: " + message(e));
  }
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : "неизвестная ошибка";
}
