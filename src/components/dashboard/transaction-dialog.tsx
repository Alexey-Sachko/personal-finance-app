"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { transactionSchema } from "@/lib/schemas";
import { createTransaction, updateTransaction } from "@/lib/actions";
import type { Account, Category, Transaction } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

// The <input type="date"> needs a YYYY-MM-DD string, so the form keeps `date`
// as a string; the shared zod schema coerces it back to a Date on validation.
type TransactionFormValues = {
  date: string;
  amount: number;
  type: "income" | "expense";
  accountId: string;
  categoryId: string;
  note?: string | null;
};

/** Format a Date as YYYY-MM-DD for <input type="date"> in local time. */
function toDateInput(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** A sensible default date: today if it falls in `month`, else that month's 1st. */
function defaultDate(month: string): string {
  const today = new Date();
  const [y, m] = month.split("-").map(Number);
  if (today.getFullYear() === y && today.getMonth() + 1 === m) return toDateInput(today);
  return `${month}-01`;
}

export function TransactionDialog({
  open,
  onOpenChange,
  editing,
  accounts,
  categories,
  month,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: Transaction | null;
  accounts: Account[];
  categories: Category[];
  month: string;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema) as never,
  });

  const type = watch("type");
  // Offer categories matching the chosen type, but never leave the list empty.
  const visibleCategories = categories.filter((c) => c.kind === type);
  const categoryOptions = visibleCategories.length > 0 ? visibleCategories : categories;

  React.useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editing) {
      reset({
        date: toDateInput(new Date(editing.date)),
        amount: editing.amount,
        type: editing.type,
        accountId: editing.accountId,
        categoryId: editing.categoryId,
        note: editing.note ?? "",
      });
    } else {
      reset({
        date: defaultDate(month),
        amount: undefined as unknown as number,
        type: "expense",
        accountId: accounts[0]?.id ?? "",
        categoryId: categories.find((c) => c.kind === "expense")?.id ?? categories[0]?.id ?? "",
        note: "",
      });
    }
  }, [open, editing, accounts, categories, month, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const res = editing
      ? await updateTransaction(editing.id, values)
      : await createTransaction(values);
    if (res.ok) onOpenChange(false);
    else setServerError(res.error);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Редактировать транзакцию" : "Новая транзакция"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="tx-date">Дата</Label>
            <Input id="tx-date" type="date" {...register("date")} />
            {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tx-amount">Сумма</Label>
            <Input id="tx-amount" type="number" step="0.01" min="0" {...register("amount")} />
            {errors.amount && <p className="text-xs text-destructive">{errors.amount.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="tx-type">Тип</Label>
            <Select id="tx-type" {...register("type")}>
              <option value="expense">Расход</option>
              <option value="income">Доход</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tx-account">Счёт</Label>
            <Select id="tx-account" {...register("accountId")}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
            {errors.accountId && (
              <p className="text-xs text-destructive">{errors.accountId.message}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tx-category">Категория</Label>
          <Select id="tx-category" {...register("categoryId")}>
            {categoryOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          {errors.categoryId && (
            <p className="text-xs text-destructive">{errors.categoryId.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tx-note">Заметка</Label>
          <Input id="tx-note" {...register("note")} placeholder="Необязательно" />
        </div>

        {serverError && <p className="text-sm text-destructive">{serverError}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {editing ? "Сохранить" : "Добавить"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
