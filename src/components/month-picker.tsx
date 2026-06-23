"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Month filter backed by the `month` URL search param. Changing it re-renders
 * the server component, so the same filter drives charts and lists.
 */
export function MonthPicker({ month, label = "Месяц" }: { month: string; label?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function onChange(value: string) {
    if (!value) return;
    const next = new URLSearchParams(params.toString());
    next.set("month", value);
    router.push(`${pathname}?${next.toString()}`);
  }

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="month-picker" className="text-muted-foreground">
        {label}
      </Label>
      <Input
        id="month-picker"
        type="month"
        value={month}
        onChange={(e) => onChange(e.target.value)}
        className="w-[160px]"
      />
    </div>
  );
}
