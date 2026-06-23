"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CategorySlice } from "@/lib/finance";
import { formatMoney } from "@/lib/utils";

export function CategoryPie({ data }: { data: CategorySlice[] }) {
  if (data.length === 0) {
    return <EmptyChart text="Нет расходов за выбранный месяц" />;
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <ResponsiveContainer width="100%" height={220} className="sm:!w-1/2">
        <PieChart>
          <Pie
            data={data}
            dataKey="total"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={55}
            outerRadius={90}
            paddingAngle={2}
          >
            {data.map((slice) => (
              <Cell key={slice.categoryId} fill={slice.color} />
            ))}
          </Pie>
          <Tooltip formatter={(value: number) => formatMoney(value)} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="space-y-1.5 text-sm sm:w-1/2">
        {data.map((slice) => (
          <li key={slice.categoryId} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: slice.color }}
              />
              {slice.name}
            </span>
            <span className="tabular-nums text-muted-foreground">{formatMoney(slice.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
