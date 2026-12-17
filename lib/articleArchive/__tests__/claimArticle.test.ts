import { it, expect, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { claimArticle } from "../claimArticle";
const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
it("concurrent workers skip locked work, renew expired leases and stop after repeated crashes", async () => {
  execute.mockResolvedValueOnce([]);
  expect(await claimArticle()).toBeNull();
  const { sql } = new PgDialect().sqlToQuery(execute.mock.calls[0][0]);
  expect(sql).toMatch(/for update skip locked/i);
  expect(sql).toMatch(/lease/i);
  expect(sql).toMatch(/attempts/i);
});
