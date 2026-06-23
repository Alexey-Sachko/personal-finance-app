import { prisma } from "@/lib/prisma";
import {
  budgetsProgressForMonth,
  expenseByCategory,
  incomeExpenseByMonth,
  monthSummary,
  totalBalance,
  transactionsForMonth,
} from "@/lib/finance";
import type { Account, Budget, Category, Transaction } from "@/lib/types";
import { currentMonth, formatMoney, monthLabel } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MonthPicker } from "@/components/month-picker";
import { CategoryPie } from "@/components/dashboard/category-pie";
import { MonthlyBars } from "@/components/dashboard/monthly-bars";
import { BudgetProgressList } from "@/components/dashboard/budget-progress-list";
import { TransactionsSection } from "@/components/dashboard/transactions-section";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month: monthParam } = await searchParams;
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonth();

  const [accountsRaw, categoriesRaw, transactionsRaw, budgetsRaw] = await Promise.all([
    prisma.account.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.transaction.findMany({ orderBy: { date: "desc" } }),
    prisma.budget.findMany({ where: { month } }),
  ]);

  const accounts: Account[] = accountsRaw.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.type as Account["type"],
    startingBalance: a.startingBalance,
    currency: a.currency,
  }));
  const categories: Category[] = categoriesRaw.map((c) => ({
    id: c.id,
    name: c.name,
    kind: c.kind as Category["kind"],
    color: c.color,
    icon: c.icon,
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
  const budgets: Budget[] = budgetsRaw.map((b) => ({
    id: b.id,
    categoryId: b.categoryId,
    month: b.month,
    limitAmount: b.limitAmount,
  }));

  const total = totalBalance(accounts, transactions);
  const summary = monthSummary(transactions, month);
  const pie = expenseByCategory(transactions, categories, month);
  const bars = incomeExpenseByMonth(transactions, month, 6);
  const progress = budgetsProgressForMonth(budgets, transactions, categories, month);
  const monthTransactions = transactionsForMonth(transactions, month);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Дашборд</h1>
          <p className="text-sm text-muted-foreground capitalize">{monthLabel(month)}</p>
        </div>
        <MonthPicker month={month} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard title="Общий баланс" value={formatMoney(total)} />
        <SummaryCard title="Доход за месяц" value={formatMoney(summary.income)} positive />
        <SummaryCard title="Расход за месяц" value={formatMoney(summary.expense)} negative />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Расходы по категориям</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryPie data={pie} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Доход и расход по месяцам</CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyBars data={bars} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Прогресс бюджетов</CardTitle>
        </CardHeader>
        <CardContent>
          <BudgetProgressList progress={progress} />
        </CardContent>
      </Card>

      <TransactionsSection
        month={month}
        transactions={monthTransactions}
        accounts={accounts}
        categories={categories}
      />
    </div>
  );
}

function SummaryCard({
  title,
  value,
  positive,
  negative,
}: {
  title: string;
  value: string;
  positive?: boolean;
  negative?: boolean;
}) {
  return (
    <Card>
      <CardContent className="py-5">
        <div className="text-sm text-muted-foreground">{title}</div>
        <div
          className={`text-2xl font-bold ${
            positive ? "text-emerald-600" : negative ? "text-rose-600" : ""
          }`}
        >
          {value}
        </div>
      </CardContent>
    </Card>
  );
}
