# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Language

Always respond in Russian (отвечай всегда на русском языке).

## Project status

Pre-implementation. The repository currently contains only an approved design spec —
[docs/superpowers/specs/2026-06-23-personal-finance-app-design.md](docs/superpowers/specs/2026-06-23-personal-finance-app-design.md)
(written in Russian) — and no application code, `package.json`, or tooling yet. That
spec is the source of truth for what to build; read it before starting work. The
notes below describe the architecture it mandates so future code stays consistent
with it.

## What this is

A single-user personal-finance web app (no auth in MVP): manual transaction entry,
CSV statement import, and a dashboard with charts. Runs locally, designed for an easy
later move to the cloud.

## Planned stack & commands

- **Next.js 15 (App Router) + TypeScript** — frontend and API in one project.
- **Prisma + SQLite** locally (`dev.db`). The Prisma provider swaps to Postgres for
  cloud without rewriting logic.
- **Tailwind CSS + shadcn/ui**, **Recharts** for charts.
- **react-hook-form + zod** — the same zod schemas validate forms on the client and
  mutations on the server.
- **Vitest** for tests.
- Run with `npm run dev` → `http://localhost:3000`.

## Architecture (non-obvious constraints)

- **Thin pages, logic in `lib/`.** All business logic lives in `lib/` as pure
  functions tested in isolation: account-balance calculation, chart aggregations (by
  category, by month), budget progress, and the CSV parser/mapper. Keep pages and
  route handlers thin — they call into `lib/`, they don't contain the logic.
- **Derived, not stored.** Account balance = `startingBalance` + sum of related
  transactions, computed on read (never persisted). Budget progress = month's
  category spend ÷ `limitAmount`, also computed.
- **Data flow:** reads go through Prisma directly from server components / route
  handlers. Mutations go through server actions or `/api` routes with zod validation.
- **Seeding:** first run seeds a default set of categories and one example account.
- **CSV import must be resilient:** show unparseable rows and keep going — one bad
  row must not fail the whole import.

## Cloud-readiness assumptions (don't break these)

The MVP intentionally bakes in single-tenant assumptions so the cloud move is
additive, not a rewrite: **one currency for the entire app**, and a single implicit
user "space". Moving to cloud later adds (rather than reworks) the Postgres provider,
auth, and a `userId` on entities. Inter-account transfers and multi-currency are
explicitly out of MVP scope.

## Data model (Prisma)

- **Account** — `id`, `name`, `type` (cash | card | savings), `startingBalance`,
  `currency`, `createdAt`.
- **Category** — `id`, `name`, `kind` (income | expense), `color`, `icon?`.
- **Transaction** — `id`, `date`, `amount`, `type` (income | expense), `accountId`,
  `categoryId`, `note?`, `createdAt`.
- **Budget** — `id`, `categoryId`, `month` (`YYYY-MM`), `limitAmount`.

## Screens

- `/` — dashboard + transactions on one page: summary cards, charts (category pie,
  income/expense over months, budget progress), filterable transaction table, an
  add-transaction **modal**, and CSV import (upload → column mapping → preview →
  save). The month filter drives both charts and the list.
- `/accounts` — accounts list with computed balances; create/edit.
- `/budgets` — monthly per-category limits with progress indicators; category CRUD.

## Testing focus

Vitest, concentrated on `lib/` logic — balances, aggregations, CSV parser — plus a
light smoke test of key API routes.
