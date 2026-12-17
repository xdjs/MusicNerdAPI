import { expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { queueArticles } from "../queueArticles";
const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
it("queues unique eligible URLs once, including track and album hints", async () => {
  execute.mockResolvedValueOnce([]);
  const link = "https://press.example/profile";
  await queueArticles("artist", [link, link + "#notes", "https://site.example/file.pdf"], {
    album: "Moon",
    track: "The Record",
  });
  expect(execute).toHaveBeenCalledTimes(1);
  const q = new PgDialect().sqlToQuery(execute.mock.calls[0][0]);
  expect(q.params.filter(v => v === link)).toHaveLength(1);
  expect(JSON.stringify(q.params)).not.toContain("file.pdf");
  expect(JSON.stringify(q.params)).toMatch(/The Record/);
  expect(JSON.stringify(q.params)).toMatch(/Moon/);
  expect(q.sql).toMatch(/on conflict/i);
});
it("does not force a research request to fail before the migration", async () => {
  execute.mockRejectedValueOnce(Error("schema absent"));
  await expect(queueArticles("artist", ["https://example.org/features"])).resolves.toBeUndefined();
});
