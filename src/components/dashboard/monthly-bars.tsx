"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyPoint } from "@/lib/finance";
import { formatMoney, monthLabel } from "@/lib/utils";

export function MonthlyBars({ data }: { data: MonthlyPoint[] }) {
  const hasData = data.some((d) => d.income > 0 || d.expense > 0);
  if (!hasData) {
    return (
      <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
        Нет данных за период
      </div>
    );
  }

  const chartData = data.map((d) => ({
    ...d,
    label: monthLabel(d.month).replace(/ \d{4}$/, ""),
  }));

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={chartData} margin={{ left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-muted" />
        <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis
          fontSize={12}
          tickLine={false}
          axisLine={false}
          width={48}
          tickFormatter={(v: number) => new Intl.NumberFormat("ru-RU", { notation: "compact" }).format(v)}
        />
        <Tooltip formatter={(value: number) => formatMoney(value)} />
        <Legend />
        <Bar dataKey="income" name="Доход" fill="#22c55e" radius={[4, 4, 0, 0]} />
        <Bar dataKey="expense" name="Расход" fill="#ef4444" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
