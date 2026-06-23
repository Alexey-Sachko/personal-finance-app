"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { budgetSchema, type BudgetInput } from "@/lib/schemas";
import { upsertBudget, deleteBudget } from "@/lib/actions";
import { formatMoney } from "@/lib/utils";
import type { BudgetProgress } from "@/lib/finance";
import type { Budget, Category } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { MonthPicker } from "@/components/month-picker";

export function BudgetManager({
  month,
  progress,
  budgets,
  expenseCategories,
}: {
  month: string;
  progress: BudgetProgress[];
  budgets: Budget[];
  expenseCategories: Category[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker month={month} />
        <Button onClick={() => setOpen(true)}>
          <Plus /> Задать лимит
        </Button>
      </div>

      {progress.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            На этот месяц бюджеты не заданы.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {progress.map((p) => (
            <Card key={p.budgetId}>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <span
                    className="inline-block h-3 w-3 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  {p.categoryName}
                </CardTitle>
                <DeleteBudgetButton id={p.budgetId} name={p.categoryName} />
              </CardHeader>
              <CardContent className="space-y-2">
                <Progress
                  value={p.percent}
                  indicatorColor={p.overBudget ? "hsl(var(--destructive))" : p.color}
                />
                <div className="flex justify-between text-sm">
                  <span className={p.overBudget ? "font-medium text-destructive" : ""}>
                    {formatMoney(p.spent)} из {formatMoney(p.limitAmount)}
                  </span>
                  <span className="text-muted-foreground">{Math.round(p.ratio * 100)}%</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {p.overBudget
                    ? `Превышение на ${formatMoney(-p.remaining)}`
                    : `Осталось ${formatMoney(p.remaining)}`}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <BudgetDialog
        open={open}
        onOpenChange={setOpen}
        month={month}
        expenseCategories={expenseCategories}
        existing={budgets}
      />
    </div>
  );
}

function DeleteBudgetButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = React.useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={pending}
      onClick={() => {
        if (!confirm(`Удалить лимит для «${name}»?`)) return;
        startTransition(async () => {
          const res = await deleteBudget(id);
          if (!res.ok) alert(res.error);
        });
      }}
    >
      <Trash2 className="text-destructive" />
    </Button>
  );
}

function BudgetDialog({
  open,
  onOpenChange,
  month,
  expenseCategories,
  existing,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  month: string;
  expenseCategories: Category[];
  existing: Budget[];
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BudgetInput>({
    resolver: zodResolver(budgetSchema),
    defaultValues: { categoryId: expenseCategories[0]?.id ?? "", month, limitAmount: 0 },
  });

  const selectedCategory = watch("categoryId");
  const existingLimit = existing.find((b) => b.categoryId === selectedCategory)?.limitAmount;

  React.useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ categoryId: expenseCategories[0]?.id ?? "", month, limitAmount: 0 });
  }, [open, month, expenseCategories, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const res = await upsertBudget(values);
    if (res.ok) onOpenChange(false);
    else setServerError(res.error);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Лимит на месяц">
      <form onSubmit={onSubmit} className="space-y-4">
        <input type="hidden" {...register("month")} value={month} />
        <div className="space-y-1.5">
          <Label htmlFor="categoryId">Категория расхода</Label>
          <Select id="categoryId" {...register("categoryId")}>
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          {existingLimit !== undefined && (
            <p className="text-xs text-muted-foreground">
              Текущий лимит: {formatMoney(existingLimit)} — будет перезаписан.
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="limitAmount">Лимит</Label>
          <Input id="limitAmount" type="number" step="0.01" {...register("limitAmount")} />
          {errors.limitAmount && (
            <p className="text-xs text-destructive">{errors.limitAmount.message}</p>
          )}
        </div>
        {serverError && <p className="text-sm text-destructive">{serverError}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button type="submit" disabled={isSubmitting || expenseCategories.length === 0}>
            Сохранить
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
