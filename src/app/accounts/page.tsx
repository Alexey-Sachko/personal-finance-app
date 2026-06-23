import { prisma } from "@/lib/prisma";
import { accountBalance, totalBalance } from "@/lib/finance";
import type { Account, Transaction } from "@/lib/types";
import { AccountManager } from "@/components/accounts/account-manager";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const [accountsRaw, transactionsRaw] = await Promise.all([
    prisma.account.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.transaction.findMany(),
  ]);

  const accounts: Account[] = accountsRaw.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.type as Account["type"],
    startingBalance: a.startingBalance,
    currency: a.currency,
  }));
  const transactions: Transaction[] = transactionsRaw.map((t) => ({
    id: t.id,
    date: t.date,
    amount: t.amount,
    type: t.type as Transaction["type"],
    accountId: t.accountId,
    categoryId: t.categoryId,
    note: t.note,
  }));

  const accountsWithBalance = accounts.map((a) => ({
    ...a,
    balance: accountBalance(a, transactions),
  }));
  const total = totalBalance(accounts, transactions);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Счета</h1>
        <p className="text-sm text-muted-foreground">
          Балансы рассчитываются автоматически из начального баланса и транзакций.
        </p>
      </div>
      <AccountManager accounts={accountsWithBalance} total={total} />
    </div>
  );
}
