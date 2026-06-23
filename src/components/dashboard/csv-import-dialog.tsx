"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  guessMapping,
  mapRows,
  parseCsv,
  toTable,
  type ColumnMapping,
  type MapResult,
} from "@/lib/csv";
import { importTransactions, type CsvImportRow } from "@/lib/actions";
import type { Account, Category } from "@/lib/types";
import { formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Step = "upload" | "map" | "preview" | "done";

const NONE = "__none__";

export function CsvImportDialog({
  open,
  onOpenChange,
  accounts,
  categories,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  accounts: Account[];
  categories: Category[];
}) {
  const [step, setStep] = React.useState<Step>("upload");
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [rows, setRows] = React.useState<string[][]>([]);
  const [mapping, setMapping] = React.useState<ColumnMapping>({ date: 0, amount: 1 });
  const [hasType, setHasType] = React.useState(false);
  const [accountId, setAccountId] = React.useState("");
  const [categoryId, setCategoryId] = React.useState("");
  const [result, setResult] = React.useState<MapResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [inserted, setInserted] = React.useState(0);
  const [pending, startTransition] = React.useTransition();

  // Reset only when the dialog transitions open. We intentionally do NOT depend
  // on accounts/categories: a successful import revalidates the page, which
  // hands down fresh array references — re-running this would wipe the success
  // screen while the dialog is still open.
  React.useEffect(() => {
    if (open) {
      setStep("upload");
      setHeaders([]);
      setRows([]);
      setResult(null);
      setError(null);
      setInserted(0);
      setAccountId(accounts[0]?.id ?? "");
      setCategoryId(categories[0]?.id ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function onFile(file: File) {
    setError(null);
    const text = await file.text();
    const table = toTable(parseCsv(text));
    if (table.headers.length === 0 || table.rows.length === 0) {
      setError("Файл пустой или не удалось его разобрать.");
      return;
    }
    setHeaders(table.headers);
    setRows(table.rows);

    const guess = guessMapping(table.headers);
    setMapping({
      date: guess.date ?? 0,
      amount: guess.amount ?? Math.min(1, table.headers.length - 1),
      type: guess.type,
      note: guess.note,
    });
    setHasType(guess.type !== undefined);
    setStep("map");
  }

  function runPreview() {
    const effective: ColumnMapping = {
      date: mapping.date,
      amount: mapping.amount,
      type: hasType ? mapping.type : undefined,
      note: mapping.note,
    };
    setResult(mapRows(rows, effective));
    setStep("preview");
  }

  function save() {
    if (!result) return;
    const payload: CsvImportRow[] = result.parsed.map((r) => ({
      date: r.date.toISOString(),
      amount: r.amount,
      type: r.type,
      note: r.note,
    }));
    startTransition(async () => {
      const res = await importTransactions(accountId, categoryId, payload);
      if (res.ok) {
        setInserted(res.data.inserted);
        setStep("done");
      } else {
        setError(res.error);
      }
    });
  }

  const columnOptions = headers.map((h, i) => (
    <option key={i} value={i}>
      {h || `Колонка ${i + 1}`}
    </option>
  ));

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Импорт транзакций из CSV"
      className="max-w-2xl"
    >
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {step === "upload" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Загрузите CSV-файл выписки. На следующем шаге вы сопоставите колонки.
          </p>
          <Input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFile(f);
            }}
          />
        </div>
      )}

      {step === "map" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Колонка с датой">
              <Select
                value={mapping.date}
                onChange={(e) => setMapping((m) => ({ ...m, date: Number(e.target.value) }))}
              >
                {columnOptions}
              </Select>
            </Field>
            <Field label="Колонка с суммой">
              <Select
                value={mapping.amount}
                onChange={(e) => setMapping((m) => ({ ...m, amount: Number(e.target.value) }))}
              >
                {columnOptions}
              </Select>
            </Field>
            <Field label="Колонка с заметкой">
              <Select
                value={mapping.note ?? NONE}
                onChange={(e) =>
                  setMapping((m) => ({
                    ...m,
                    note: e.target.value === NONE ? undefined : Number(e.target.value),
                  }))
                }
              >
                <option value={NONE}>— нет —</option>
                {columnOptions}
              </Select>
            </Field>
            <Field label="Колонка с типом">
              <Select
                value={hasType ? mapping.type ?? NONE : NONE}
                onChange={(e) => {
                  if (e.target.value === NONE) {
                    setHasType(false);
                  } else {
                    setHasType(true);
                    setMapping((m) => ({ ...m, type: Number(e.target.value) }));
                  }
                }}
              >
                <option value={NONE}>по знаку суммы</option>
                {columnOptions}
              </Select>
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">
            Если колонки типа нет, доход/расход определяется по знаку суммы (минус — расход).
          </p>
          <PreviewRows headers={headers} rows={rows.slice(0, 3)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStep("upload")}>
              Назад
            </Button>
            <Button onClick={runPreview}>Предпросмотр</Button>
          </div>
        </div>
      )}

      {step === "preview" && result && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 text-sm">
            <Badge variant="income">Готово к импорту: {result.parsed.length}</Badge>
            {result.errors.length > 0 && (
              <Badge variant="expense">С ошибками: {result.errors.length}</Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Счёт">
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Категория">
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="max-h-64 overflow-y-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Дата</TableHead>
                  <TableHead>Тип</TableHead>
                  <TableHead className="text-right">Сумма</TableHead>
                  <TableHead>Заметка</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.parsed.slice(0, 50).map((r) => (
                  <TableRow key={r.rowIndex}>
                    <TableCell className="tabular-nums">
                      {r.date.toLocaleDateString("ru-RU")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.type === "income" ? "income" : "expense"}>
                        {r.type === "income" ? "доход" : "расход"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(r.amount)}</TableCell>
                    <TableCell className="max-w-[160px] truncate text-muted-foreground">
                      {r.note ?? ""}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {result.errors.length > 0 && (
            <div className="space-y-1 rounded-md border border-destructive/30 bg-destructive/5 p-3">
              <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                <AlertTriangle className="h-4 w-4" /> Пропущенные строки
              </div>
              <ul className="max-h-32 space-y-0.5 overflow-y-auto text-xs text-muted-foreground">
                {result.errors.slice(0, 50).map((e) => (
                  <li key={e.rowIndex}>
                    Строка {e.rowIndex + 2}: {e.reason} — <code>{e.raw.join(", ")}</code>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStep("map")}>
              Назад
            </Button>
            <Button onClick={save} disabled={pending || result.parsed.length === 0}>
              Импортировать {result.parsed.length}
            </Button>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="space-y-4 py-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <p className="text-sm">Импортировано транзакций: {inserted}.</p>
          <Button onClick={() => onOpenChange(false)}>Закрыть</Button>
        </div>
      )}
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function PreviewRows({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {headers.map((h, i) => (
              <TableHead key={i}>{h || `Колонка ${i + 1}`}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i}>
              {headers.map((_, j) => (
                <TableCell key={j} className="text-muted-foreground">
                  {r[j] ?? ""}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
