"use client";

import Link from "next/link";
import type { BudgetProgress } from "@/lib/finance";
import { formatMoney } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

export function BudgetProgressList({ progress }: { progress: BudgetProgress[] }) {
  if (progress.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        На этот месяц бюджеты не заданы.{" "}
        <Link href="/budgets" className="text-primary underline-offset-4 hover:underline">
          Задать лимиты
        </Link>
      </p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {progress.map((p) => (
        <div key={p.budgetId} className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: p.color }}
              />
              {p.categoryName}
            </span>
            <span className={p.overBudget ? "font-medium text-destructive" : "text-muted-foreground"}>
              {formatMoney(p.spent)} / {formatMoney(p.limitAmount)}
            </span>
          </div>
          <Progress
            value={p.percent}
            indicatorColor={p.overBudget ? "hsl(var(--destructive))" : p.color}
          />
        </div>
      ))}
    </div>
  );
}
