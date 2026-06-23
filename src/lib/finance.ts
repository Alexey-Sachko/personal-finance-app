import type { Account, Budget, Category, Transaction } from "./types";
import { monthKey } from "./utils";

// Pure finance logic. No Prisma, no I/O — fully unit-testable.

/** Signed effect of a transaction on a balance: income adds, expense subtracts. */
export function signedAmount(t: Pick<Transaction, "amount" | "type">): number {
  return t.type === "income" ? t.amount : -t.amount;
}

/**
 * Current balance of an account = startingBalance + sum of signed transactions.
 * Computed on read; never persisted.
 */
export function accountBalance(account: Account, transactions: Transaction[]): number {
  return transactions
    .filter((t) => t.accountId === account.id)
    .reduce((sum, t) => sum + signedAmount(t), account.startingBalance);
}

/** Total balance across all accounts. */
export function totalBalance(accounts: Account[], transactions: Transaction[]): number {
  return accounts.reduce((sum, acc) => sum + accountBalance(acc, transactions), 0);
}

/** Filter transactions to a given YYYY-MM month. */
export function transactionsForMonth(transactions: Transaction[], month: string): Transaction[] {
  return transactions.filter((t) => monthKey(t.date) === month);
}

export interface MonthSummary {
  income: number;
  expense: number;
  net: number;
}

/** Income/expense totals for a month. */
export function monthSummary(transactions: Transaction[], month: string): MonthSummary {
  const inMonth = transactionsForMonth(transactions, month);
  const income = inMonth
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);
  const expense = inMonth
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);
  return { income, expense, net: income - expense };
}

export interface CategorySlice {
  categoryId: string;
  name: string;
  color: string;
  total: number;
}

/**
 * Expense totals grouped by category for a month (for the pie chart).
 * Sorted descending by amount; categories with no spend are omitted.
 */
export function expenseByCategory(
  transactions: Transaction[],
  categories: Category[],
  month: string
): CategorySlice[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();

  for (const t of transactionsForMonth(transactions, month)) {
    if (t.type !== "expense") continue;
    totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.amount);
  }

  return [...totals.entries()]
    .map(([categoryId, total]) => {
      const cat = byId.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? "Без категории",
        color: cat?.color ?? "#64748b",
        total,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export interface MonthlyPoint {
  month: string; // YYYY-MM
  income: number;
  expense: number;
}

/**
 * Income/expense per month over the last `months` months ending at `endMonth`
 * (inclusive). Months with no transactions are still emitted as zeros so the
 * chart has a continuous axis.
 */
export function incomeExpenseByMonth(
  transactions: Transaction[],
  endMonth: string,
  months = 6
): MonthlyPoint[] {
  const [year, m] = endMonth.split("-").map(Number);
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(year, m - 1 - i, 1);
    keys.push(monthKey(d));
  }

  const acc = new Map<string, MonthlyPoint>(
    keys.map((month) => [month, { month, income: 0, expense: 0 }])
  );

  for (const t of transactions) {
    const key = monthKey(t.date);
    const point = acc.get(key);
    if (!point) continue;
    if (t.type === "income") point.income += t.amount;
    else point.expense += t.amount;
  }

  return keys.map((k) => acc.get(k)!);
}

export interface BudgetProgress {
  budgetId: string;
  categoryId: string;
  categoryName: string;
  color: string;
  month: string;
  limitAmount: number;
  spent: number;
  /** Ratio spent/limit, clamped to [0, ∞). 1 means at limit. */
  ratio: number;
  /** ratio capped at 1, for a progress bar width. */
  percent: number;
  overBudget: boolean;
  remaining: number;
}

/** Progress for a single budget = month's category expense ÷ limitAmount. */
export function budgetProgress(
  budget: Budget,
  transactions: Transaction[],
  categories: Category[]
): BudgetProgress {
  const category = categories.find((c) => c.id === budget.categoryId);
  const spent = transactionsForMonth(transactions, budget.month)
    .filter((t) => t.type === "expense" && t.categoryId === budget.categoryId)
    .reduce((s, t) => s + t.amount, 0);

  const ratio = budget.limitAmount > 0 ? spent / budget.limitAmount : 0;

  return {
    budgetId: budget.id,
    categoryId: budget.categoryId,
    categoryName: category?.name ?? "Без категории",
    color: category?.color ?? "#64748b",
    month: budget.month,
    limitAmount: budget.limitAmount,
    spent,
    ratio,
    percent: Math.min(ratio, 1) * 100,
    overBudget: spent > budget.limitAmount,
    remaining: budget.limitAmount - spent,
  };
}

/** Budget progress for every budget in a given month. */
export function budgetsProgressForMonth(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[],
  month: string
): BudgetProgress[] {
  return budgets
    .filter((b) => b.month === month)
    .map((b) => budgetProgress(b, transactions, categories));
}
