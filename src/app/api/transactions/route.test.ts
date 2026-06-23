import { describe, it, expect, vi } from "vitest";

// Light smoke test of the key API route. Prisma is mocked so the test stays a
// pure unit test (no DB), exercising the handler wiring + zod validation path.

const findMany = vi.fn();
const create = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    transaction: {
      findMany: (...args: unknown[]) => findMany(...args),
      create: (...args: unknown[]) => create(...args),
    },
  },
}));

import { GET, POST } from "./route";

describe("GET /api/transactions", () => {
  it("returns 200 with the transaction list", async () => {
    findMany.mockResolvedValueOnce([{ id: "t1" }]);
    const res = await GET(new Request("http://localhost/api/transactions"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ transactions: [{ id: "t1" }] });
  });

  it("passes account/category filters through to Prisma", async () => {
    findMany.mockResolvedValueOnce([]);
    await GET(new Request("http://localhost/api/transactions?accountId=a1&categoryId=c1"));
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { accountId: "a1", categoryId: "c1" } })
    );
  });
});

describe("POST /api/transactions", () => {
  it("rejects invalid input with 422", async () => {
    const res = await POST(
      new Request("http://localhost/api/transactions", {
        method: "POST",
        body: JSON.stringify({ amount: -5 }),
      })
    );
    expect(res.status).toBe(422);
    expect(create).not.toHaveBeenCalled();
  });

  it("creates a transaction on valid input", async () => {
    create.mockResolvedValueOnce({ id: "new" });
    const res = await POST(
      new Request("http://localhost/api/transactions", {
        method: "POST",
        body: JSON.stringify({
          date: "2026-06-23",
          amount: 100,
          type: "expense",
          accountId: "a1",
          categoryId: "c1",
        }),
      })
    );
    expect(res.status).toBe(201);
    expect(create).toHaveBeenCalledOnce();
  });
});
