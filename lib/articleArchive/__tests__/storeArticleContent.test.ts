import { expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { storeArticleContent } from "../storeArticleContent";
it("indexes the last paragraph beyond 50k and keeps a keyword at a split searchable", async () => {
  const execute = vi.fn().mockResolvedValue([]);
  const text = "a ".repeat(749) + "turntable " + "records ".repeat(7000) + "\n\nendnote";
  await storeArticleContent({ execute }, "e", text, []);
  const params = new PgDialect().sqlToQuery(execute.mock.calls[0][0]).params;
  expect(JSON.stringify(params)).toContain("endnote");
  expect(JSON.stringify(params)).toContain("turntable");
});
