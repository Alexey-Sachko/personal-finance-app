"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { accountSchema, type AccountInput } from "@/lib/schemas";
import { createAccount, updateAccount, deleteAccount } from "@/lib/actions";
import { formatMoney } from "@/lib/utils";
import type { Account } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type AccountWithBalance = Account & { balance: number };

const typeLabels: Record<Account["type"], string> = {
  cash: "Наличные",
  card: "Карта",
  savings: "Накопления",
};

export function AccountManager({
  accounts,
  total,
}: {
  accounts: AccountWithBalance[];
  total: number;
}) {
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AccountWithBalance | null>(null);

  function openCreate() {
    setEditing(null);
    setOpen(true);
  }
  function openEdit(account: AccountWithBalance) {
    setEditing(account);
    setOpen(true);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex items-center justify-between py-4">
          <div>
            <div className="text-sm text-muted-foreground">Общий баланс</div>
            <div className="text-2xl font-bold">{formatMoney(total)}</div>
          </div>
          <Button onClick={openCreate}>
            <Plus /> Новый счёт
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {accounts.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">Счетов пока нет.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Название</TableHead>
                  <TableHead>Тип</TableHead>
                  <TableHead className="text-right">Начальный баланс</TableHead>
                  <TableHead className="text-right">Текущий баланс</TableHead>
                  <TableHead className="w-[1%]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.name}</TableCell>
                    <TableCell>{typeLabels[a.type]}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(a.startingBalance)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatMoney(a.balance)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(a)}>
                          <Pencil />
                        </Button>
                        <DeleteButton id={a.id} name={a.name} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AccountDialog open={open} onOpenChange={setOpen} editing={editing} />
    </div>
  );
}

function DeleteButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = React.useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={pending}
      onClick={() => {
        if (!confirm(`Удалить счёт «${name}»? Все его транзакции тоже будут удалены.`)) return;
        startTransition(async () => {
          const res = await deleteAccount(id);
          if (!res.ok) alert(res.error);
        });
      }}
    >
      <Trash2 className="text-destructive" />
    </Button>
  );
}

function AccountDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: AccountWithBalance | null;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AccountInput>({
    resolver: zodResolver(accountSchema),
    defaultValues: { name: "", type: "card", startingBalance: 0 },
  });

  React.useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset(
      editing
        ? { name: editing.name, type: editing.type, startingBalance: editing.startingBalance }
        : { name: "", type: "card", startingBalance: 0 }
    );
  }, [open, editing, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const res = editing ? await updateAccount(editing.id, values) : await createAccount(values);
    if (res.ok) onOpenChange(false);
    else setServerError(res.error);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Редактировать счёт" : "Новый счёт"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Название</Label>
          <Input id="name" {...register("name")} placeholder="Основная карта" />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="type">Тип</Label>
          <Select id="type" {...register("type")}>
            <option value="card">Карта</option>
            <option value="cash">Наличные</option>
            <option value="savings">Накопления</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="startingBalance">Начальный баланс</Label>
          <Input
            id="startingBalance"
            type="number"
            step="0.01"
            {...register("startingBalance")}
          />
          {errors.startingBalance && (
            <p className="text-xs text-destructive">{errors.startingBalance.message}</p>
          )}
        </div>
        {serverError && <p className="text-sm text-destructive">{serverError}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {editing ? "Сохранить" : "Создать"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
