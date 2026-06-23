import { z } from "zod";

// Shared zod schemas — used by react-hook-form on the client and to validate
// mutations on the server (single source of truth).

export const accountTypeEnum = z.enum(["cash", "card", "savings"]);
export const categoryKindEnum = z.enum(["income", "expense"]);
export const transactionTypeEnum = z.enum(["income", "expense"]);

export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Месяц должен быть в формате YYYY-MM");

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Укажите название счёта").max(80),
  type: accountTypeEnum,
  startingBalance: z.coerce.number().finite("Некорректная сумма"),
});
export type AccountInput = z.infer<typeof accountSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Укажите название категории").max(80),
  kind: categoryKindEnum,
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Цвет в формате #RRGGBB")
    .default("#64748b"),
  icon: z.string().trim().max(40).optional().nullable(),
});
export type CategoryInput = z.infer<typeof categorySchema>;

export const transactionSchema = z.object({
  date: z.coerce.date({ errorMap: () => ({ message: "Некорректная дата" }) }),
  amount: z.coerce.number().positive("Сумма должна быть больше нуля"),
  type: transactionTypeEnum,
  accountId: z.string().min(1, "Выберите счёт"),
  categoryId: z.string().min(1, "Выберите категорию"),
  note: z.string().trim().max(200).optional().nullable(),
});
export type TransactionInput = z.infer<typeof transactionSchema>;

export const budgetSchema = z.object({
  categoryId: z.string().min(1, "Выберите категорию"),
  month: monthSchema,
  limitAmount: z.coerce.number().positive("Лимит должен быть больше нуля"),
});
export type BudgetInput = z.infer<typeof budgetSchema>;

// CSV import: a single mapped/parsed row ready to be persisted.
export const csvRowSchema = z.object({
  date: z.coerce.date(),
  amount: z.coerce.number().positive(),
  type: transactionTypeEnum,
  note: z.string().trim().max(200).optional().nullable(),
});
