import { prisma } from "@/lib/prisma";
import { budgetsProgressForMonth } from "@/lib/finance";
import type { Budget, Category, Transaction } from "@/lib/types";
import { currentMonth } from "@/lib/utils";
import { BudgetManager } from "@/components/budgets/budget-manager";
import { CategoryManager } from "@/components/budgets/category-manager";

export const dynamic = "force-dynamic";

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month: monthParam } = await searchParams;
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonth();

  const [categoriesRaw, budgetsRaw, transactionsRaw] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.budget.findMany({ where: { month } }),
    prisma.transaction.findMany(),
  ]);

  const categories: Category[] = categoriesRaw.map((c) => ({
    id: c.id,
    name: c.name,
    kind: c.kind as Category["kind"],
    color: c.color,
    icon: c.icon,
  }));
  const budgets: Budget[] = budgetsRaw.map((b) => ({
    id: b.id,
    categoryId: b.categoryId,
    month: b.month,
    limitAmount: b.limitAmount,
  }));
  const transactions: Transaction[] = transactionsRaw.map((t) => ({
    id: t.id,
    date: t.date,
    amount: t.amount,
    type: t.type as Transaction["type"],
    accountId: t.accountId,
    categoryId: t.categoryId,
    note: t.note,
  }));

  const progress = budgetsProgressForMonth(budgets, transactions, categories, month);
  const expenseCategories = categories.filter((c) => c.kind === "expense");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Бюджеты</h1>
        <p className="text-sm text-muted-foreground">
          Лимиты расходов по категориям на месяц и прогресс по ним.
        </p>
      </div>
      <BudgetManager
        month={month}
        progress={progress}
        budgets={budgets}
        expenseCategories={expenseCategories}
      />
      <CategoryManager categories={categories} />
    </div>
  );
}
