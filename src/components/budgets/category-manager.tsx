"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { categorySchema, type CategoryInput } from "@/lib/schemas";
import { createCategory, updateCategory, deleteCategory } from "@/lib/actions";
import type { Category } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export function CategoryManager({ categories }: { categories: Category[] }) {
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Category | null>(null);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>Категории</CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus /> Категория
        </Button>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <div
              key={c.id}
              className="group flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm"
            >
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: c.color }}
              />
              <span>{c.name}</span>
              <Badge variant={c.kind === "income" ? "income" : "expense"}>
                {c.kind === "income" ? "доход" : "расход"}
              </Badge>
              <button
                className="text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setEditing(c);
                  setOpen(true);
                }}
                aria-label="Редактировать"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <DeleteCategoryButton id={c.id} name={c.name} />
            </div>
          ))}
        </div>
      </CardContent>
      <CategoryDialog open={open} onOpenChange={setOpen} editing={editing} />
    </Card>
  );
}

function DeleteCategoryButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = React.useTransition();
  return (
    <button
      className="text-muted-foreground hover:text-destructive disabled:opacity-50"
      disabled={pending}
      aria-label="Удалить"
      onClick={() => {
        if (!confirm(`Удалить категорию «${name}»? Связанные транзакции и бюджеты удалятся.`))
          return;
        startTransition(async () => {
          const res = await deleteCategory(id);
          if (!res.ok) alert(res.error);
        });
      }}
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  );
}

function CategoryDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: Category | null;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", kind: "expense", color: "#64748b", icon: "" },
  });

  React.useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset(
      editing
        ? { name: editing.name, kind: editing.kind, color: editing.color, icon: editing.icon ?? "" }
        : { name: "", kind: "expense", color: "#64748b", icon: "" }
    );
  }, [open, editing, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const res = editing ? await updateCategory(editing.id, values) : await createCategory(values);
    if (res.ok) onOpenChange(false);
    else setServerError(res.error);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Редактировать категорию" : "Новая категория"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="cat-name">Название</Label>
          <Input id="cat-name" {...register("name")} placeholder="Продукты" />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="cat-kind">Тип</Label>
            <Select id="cat-kind" {...register("kind")}>
              <option value="expense">Расход</option>
              <option value="income">Доход</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-color">Цвет</Label>
            <Input id="cat-color" type="color" {...register("color")} className="h-9 p-1" />
            {errors.color && <p className="text-xs text-destructive">{errors.color.message}</p>}
          </div>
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
