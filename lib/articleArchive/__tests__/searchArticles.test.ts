import { it, expect, vi } from "vitest";
import { searchArticles } from "../searchArticles";
import { renderSql } from "@/lib/db/__tests__/renderSql";
const run = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute: run } }));
const article = {
  units: 32,
  id: "10000000-0000-4000-8000-000000000001",
  digest: "a".repeat(64),
  url: "https://press.example/profile",
  title: "A profile",
  passage: "The band saved the drum loop.",
};

it("binds the artist and user query and never passes along a body, secrets or a broken result", async () => {
  run.mockResolvedValueOnce([
    null,
    { ...article, url: "https://press.example/?token=unsafe" },
    { ...article, body: "never" },
  ]);
  expect(await searchArticles("user-artist", "drum loop")).toEqual([article]);
  const { text, params } = renderSql(run.mock.calls[0][0]);
  expect(text).toContain("article_passages");
  expect(text).toContain("terms @@");
  expect(params).toContain("user-artist");
  expect(text).not.toContain("drum loop");
});
it("does no work for punctuation only", async () => {
  run.mockClear();
  expect(await searchArticles("a", "?!")).toEqual([]);
  expect(run).not.toHaveBeenCalled();
});
it("does not bury a specific clue under repeated mentions of the artist", async () => {
  run.mockClear().mockResolvedValueOnce([]);
  await searchArticles("a", "What did Low do with a tape machine?", ["Low"]);
  expect(renderSql(run.mock.calls[0][0]).params).toContain("tape | machine");
});
