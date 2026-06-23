import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Default category set + one example account, created on first run only.
const DEFAULT_CATEGORIES: {
  name: string;
  kind: "income" | "expense";
  color: string;
  icon: string;
}[] = [
  { name: "Зарплата", kind: "income", color: "#22c55e", icon: "Wallet" },
  { name: "Подработка", kind: "income", color: "#16a34a", icon: "Briefcase" },
  { name: "Продукты", kind: "expense", color: "#ef4444", icon: "ShoppingCart" },
  { name: "Кафе и рестораны", kind: "expense", color: "#f97316", icon: "Utensils" },
  { name: "Транспорт", kind: "expense", color: "#3b82f6", icon: "Car" },
  { name: "Жильё", kind: "expense", color: "#8b5cf6", icon: "Home" },
  { name: "Развлечения", kind: "expense", color: "#ec4899", icon: "Gamepad2" },
  { name: "Здоровье", kind: "expense", color: "#14b8a6", icon: "HeartPulse" },
  { name: "Покупки", kind: "expense", color: "#eab308", icon: "ShoppingBag" },
  { name: "Прочее", kind: "expense", color: "#64748b", icon: "MoreHorizontal" },
];

async function main() {
  const existingCategories = await prisma.category.count();
  if (existingCategories === 0) {
    await prisma.category.createMany({ data: DEFAULT_CATEGORIES });
    console.log(`Создано категорий: ${DEFAULT_CATEGORIES.length}`);
  } else {
    console.log("Категории уже существуют — пропускаем.");
  }

  const existingAccounts = await prisma.account.count();
  if (existingAccounts === 0) {
    await prisma.account.create({
      data: {
        name: "Основная карта",
        type: "card",
        startingBalance: 0,
        currency: "RUB",
      },
    });
    console.log("Создан счёт-пример: «Основная карта».");
  } else {
    console.log("Счета уже существуют — пропускаем.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
