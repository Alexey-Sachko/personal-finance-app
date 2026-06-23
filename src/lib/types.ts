// Plain domain types used by the pure lib/ functions, decoupled from Prisma so
// the logic can be unit-tested in isolation.

export type AccountType = "cash" | "card" | "savings";
export type CategoryKind = "income" | "expense";
export type TransactionType = "income" | "expense";

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  startingBalance: number;
  currency: string;
}

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  color: string;
  icon?: string | null;
}

export interface Transaction {
  id: string;
  date: Date;
  amount: number;
  type: TransactionType;
  accountId: string;
  categoryId: string;
  note?: string | null;
}

export interface Budget {
  id: string;
  categoryId: string;
  month: string; // YYYY-MM
  limitAmount: number;
}
