"use client";

import * as React from "react";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import type { Account, Category, Transaction } from "@/lib/types";
import { deleteTransaction } from "@/lib/actions";
import { formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TransactionDialog } from "./transaction-dialog";
import { CsvImportDialog } from "./csv-import-dialog";

export function TransactionsSection({
  month,
  transactions,
  accounts,
  categories,
}: {
  month: string;
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
}) {
  const [accountFilter, setAccountFilter] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Transaction | null>(null);

  const accountById = React.useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );
  const categoryById = React.useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filtered = transactions.filter(
    (t) =>
      (!accountFilter || t.accountId === accountFilter) &&
      (!categoryFilter || t.categoryId === categoryFilter)
  );

  const dateFmt = new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }
  function openEdit(t: Transaction) {
    setEditing(t);
    setDialogOpen(true);
  }

  const noAccounts = accounts.length === 0;

  return (
    <Card>
      <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>Транзакции за месяц</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="w-auto"
          >
            <option value="">Все счета</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-auto"
          >
            <option value="">Все категории</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Button variant="outline" onClick={() => setImportOpen(true)} disabled={noAccounts}>
            <Upload /> Импорт CSV
          </Button>
          <Button onClick={openCreate} disabled={noAccounts}>
            <Plus /> Добавить
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {noAccounts ? (
          <p className="p-6 text-sm text-muted-foreground">
            Сначала создайте хотя бы один счёт на странице «Счета».
          </p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">Транзакций за выбранный период нет.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Категория</TableHead>
                <TableHead>Счёт</TableHead>
                <TableHead>Заметка</TableHead>
                <TableHead className="text-right">Сумма</TableHead>
                <TableHead className="w-[1%]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((t) => {
                const cat = categoryById.get(t.categoryId);
                const acc = accountById.get(t.accountId);
                return (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {dateFmt.format(new Date(t.date))}
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat?.color ?? "#64748b" }}
                        />
                        {cat?.name ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell>{acc?.name ?? "—"}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">
                      {t.note ?? ""}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={t.type === "income" ? "income" : "expense"}>
                        {t.type === "income" ? "+" : "−"}
                        {formatMoney(t.amount)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(t)}>
                          <Pencil />
                        </Button>
                        <DeleteTransactionButton id={t.id} />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <TransactionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        accounts={accounts}
        categories={categories}
        month={month}
      />
      <CsvImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        accounts={accounts}
        categories={categories}
      />
    </Card>
  );
}

function DeleteTransactionButton({ id }: { id: string }) {
  const [pending, startTransition] = React.useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={pending}
      onClick={() => {
        if (!confirm("Удалить транзакцию?")) return;
        startTransition(async () => {
          const res = await deleteTransaction(id);
          if (!res.ok) alert(res.error);
        });
      }}
    >
      <Trash2 className="text-destructive" />
    </Button>
  );
}
