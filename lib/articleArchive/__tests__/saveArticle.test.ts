import { expect, it, vi } from "vitest";
import { saveArticle } from "../saveArticle";
import type { Article, ArticleClaim, Proof } from "../types";
const m = vi.hoisted(() => ({ exec: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/db/db", () => ({
  db: { transaction: (fn: (tx: unknown) => unknown) => fn({ execute: m.exec }) },
}));
vi.mock("../articleAccess", () => ({ articleAccess: m.access }));
const url = "https://example.org/profile";
const job: ArticleClaim = { artistId: "a", url, id: "q", lease: "l", requested: [] };
const page: Article = {
  body: "Page ".repeat(15000),
  byline: null,
  title: "Festival",
  status: "ready",
  publishedAt: null,
  images: [],
  finalUrl: url,
};
const proof: Proof = { proof: "vault", vaultId: "v", vaultHash: "hash", subjects: [] };
it("does not retain text or pictures after another worker took over", async () => {
  m.exec.mockResolvedValueOnce([]);
  expect(await saveArticle(job, page, proof, [])).toBe(false);
  expect(m.exec).toHaveBeenCalledTimes(1);
});
it("rechecks a change to the vault text in the write transaction", async () => {
  m.exec.mockReset().mockResolvedValueOnce([{ id: "q" }]);
  m.access.mockResolvedValueOnce({ id: "v", hash: "different" });
  expect(await saveArticle(job, page, proof, [])).toBe(false);
  expect(m.exec).toHaveBeenCalledTimes(1);
});
