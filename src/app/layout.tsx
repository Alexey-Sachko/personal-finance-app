import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Личные финансы",
  description: "Учёт личных финансов: транзакции, импорт CSV, дашборд",
};

const nav = [
  { href: "/", label: "Дашборд" },
  { href: "/accounts", label: "Счета" },
  { href: "/budgets", label: "Бюджеты" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="min-h-screen bg-muted/30">
        <header className="border-b bg-background">
          <div className="container flex h-14 items-center gap-6">
            <span className="font-semibold">💰 Финансы</span>
            <nav className="flex items-center gap-1 text-sm">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="container py-6">{children}</main>
      </body>
    </html>
  );
}
