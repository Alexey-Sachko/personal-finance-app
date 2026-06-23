import { describe, it, expect } from "vitest";
import {
  accountBalance,
  totalBalance,
  monthSummary,
  expenseByCategory,
  incomeExpenseByMonth,
  budgetProgress,
  budgetsProgressForMonth,
  signedAmount,
} from "./finance";
import type { Account, Budget, Category, Transaction } from "./types";

const accounts: Account[] = [
  { id: "a1", name: "Card", type: "card", startingBalance: 1000, currency: "RUB" },
  { id: "a2", name: "Cash", type: "cash", startingBalance: 500, currency: "RUB" },
];

const categories: Category[] = [
  { id: "c1", name: "Продукты", kind: "expense", color: "#ef4444" },
  { id: "c2", name: "Транспорт", kind: "expense", color: "#3b82f6" },
  { id: "c3", name: "Зарплата", kind: "income", color: "#22c55e" },
];

const tx = (over: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36),
  date: new Date("2026-06-10"),
  amount: 100,
  type: "expense",
  accountId: "a1",
  categoryId: "c1",
  note: null,
  ...over,
});

describe("signedAmount", () => {
  it("income is positive, expense negative", () => {
    expect(signedAmount({ amount: 100, type: "income" })).toBe(100);
    expect(signedAmount({ amount: 100, type: "expense" })).toBe(-100);
  });
});

describe("accountBalance", () => {
  it("starting balance + signed transactions of that account only", () => {
    const transactions = [
      tx({ accountId: "a1", type: "expense", amount: 200 }),
      tx({ accountId: "a1", type: "income", amount: 50 }),
      tx({ accountId: "a2", type: "expense", amount: 999 }), // other account
    ];
    expect(accountBalance(accounts[0], transactions)).toBe(1000 - 200 + 50);
  });

  it("equals starting balance when no transactions", () => {
    expect(accountBalance(accounts[0], [])).toBe(1000);
  });
});

describe("totalBalance", () => {
  it("sums computed balances of all accounts", () => {
    const transactions = [
      tx({ accountId: "a1", type: "expense", amount: 100 }),
      tx({ accountId: "a2", type: "income", amount: 300 }),
    ];
    // a1: 1000-100=900, a2: 500+300=800
    expect(totalBalance(accounts, transactions)).toBe(1700);
  });
});

describe("monthSummary", () => {
  it("totals income/expense/net for the month, ignoring other months", () => {
    const transactions = [
      tx({ date: new Date("2026-06-01"), type: "income", amount: 1000, categoryId: "c3" }),
      tx({ date: new Date("2026-06-15"), type: "expense", amount: 300 }),
      tx({ date: new Date("2026-06-20"), type: "expense", amount: 200 }),
      tx({ date: new Date("2026-05-31"), type: "expense", amount: 9999 }), // other month
    ];
    expect(monthSummary(transactions, "2026-06")).toEqual({
      income: 1000,
      expense: 500,
      net: 500,
    });
  });
});

describe("expenseByCategory", () => {
  it("groups expenses by category for the month, sorted desc", () => {
    const transactions = [
      tx({ categoryId: "c1", amount: 100 }),
      tx({ categoryId: "c1", amount: 50 }),
      tx({ categoryId: "c2", amount: 400 }),
      tx({ categoryId: "c3", type: "income", amount: 9999 }), // income ignored
      tx({ date: new Date("2026-05-01"), categoryId: "c1", amount: 1 }), // other month
    ];
    const result = expenseByCategory(transactions, categories, "2026-06");
    expect(result).toEqual([
      { categoryId: "c2", name: "Транспорт", color: "#3b82f6", total: 400 },
      { categoryId: "c1", name: "Продукты", color: "#ef4444", total: 150 },
    ]);
  });

  it("returns empty array when no expenses", () => {
    expect(expenseByCategory([], categories, "2026-06")).toEqual([]);
  });
});

describe("incomeExpenseByMonth", () => {
  it("emits a continuous range of months including empty ones", () => {
    const transactions = [
      tx({ date: new Date("2026-06-05"), type: "income", amount: 1000 }),
      tx({ date: new Date("2026-06-10"), type: "expense", amount: 400 }),
      tx({ date: new Date("2026-04-10"), type: "expense", amount: 200 }),
    ];
    const result = incomeExpenseByMonth(transactions, "2026-06", 3);
    expect(result).toEqual([
      { month: "2026-04", income: 0, expense: 200 },
      { month: "2026-05", income: 0, expense: 0 },
      { month: "2026-06", income: 1000, expense: 400 },
    ]);
  });
});

describe("budgetProgress", () => {
  const budget: Budget = { id: "b1", categoryId: "c1", month: "2026-06", limitAmount: 1000 };

  it("computes spent, ratio and remaining under budget", () => {
    const transactions = [
      tx({ categoryId: "c1", amount: 300 }),
      tx({ categoryId: "c1", amount: 200 }),
      tx({ categoryId: "c2", amount: 9999 }), // other category
    ];
    const p = budgetProgress(budget, transactions, categories);
    expect(p.spent).toBe(500);
    expect(p.ratio).toBe(0.5);
    expect(p.percent).toBe(50);
    expect(p.overBudget).toBe(false);
    expect(p.remaining).toBe(500);
    expect(p.categoryName).toBe("Продукты");
  });

  it("flags over-budget and caps percent at 100", () => {
    const transactions = [tx({ categoryId: "c1", amount: 1500 })];
    const p = budgetProgress(budget, transactions, categories);
    expect(p.spent).toBe(1500);
    expect(p.ratio).toBe(1.5);
    expect(p.percent).toBe(100);
    expect(p.overBudget).toBe(true);
    expect(p.remaining).toBe(-500);
  });
});

describe("budgetsProgressForMonth", () => {
  it("only includes budgets for the requested month", () => {
    const budgets: Budget[] = [
      { id: "b1", categoryId: "c1", month: "2026-06", limitAmount: 1000 },
      { id: "b2", categoryId: "c2", month: "2026-05", limitAmount: 500 },
    ];
    const result = budgetsProgressForMonth(budgets, [], categories, "2026-06");
    expect(result).toHaveLength(1);
    expect(result[0].budgetId).toBe("b1");
  });
});
