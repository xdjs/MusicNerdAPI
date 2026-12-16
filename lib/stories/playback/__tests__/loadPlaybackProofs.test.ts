import { expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { loadPlaybackProofs } from "../loadPlaybackProofs";
import { artistId, source, excerpt } from "./fixture";
const need = {
  key: "a",
  mode: "story" as const,
  id: source.id,
  kind: source.sourceKind,
  fragment: excerpt,
};
it("requires a scoped lookup, keeps text bound and isolates evidence per claim", async () => {
  const execute = vi.fn().mockResolvedValue([{ ...source, proofKey: "a" }, {}]);
  expect((await loadPlaybackProofs({ execute }, [artistId], [])).size).toBe(0);
  expect(execute).not.toHaveBeenCalled();
  await expect(loadPlaybackProofs({ execute }, [], [need])).rejects.toThrow();
  const results = await loadPlaybackProofs(
    { execute },
    [artistId],
    [need, { ...need, key: "b", fragment: "other" }],
  );
  expect(results.get("a")).toEqual(source);
  expect(results.get("b")).toBeUndefined();
  const q = new PgDialect().sqlToQuery(execute.mock.calls[0][0]);
  expect(q.sql).not.toContain(excerpt);
  expect(q.sql).toContain("regexp_split_to_table");
  expect(q.params.some(p => String(p).includes(excerpt))).toBe(true);
});

it("preserves the two line boundaries on an archived page", async () => {
  const execute = vi.fn().mockResolvedValue([]);
  const line = { ...need, mode: "line" as const, fragment: "Prod. by K." };
  await loadPlaybackProofs({ execute }, [artistId], [line]);
  const q = new PgDialect().sqlToQuery(execute.mock.calls[0][0]);
  expect(q.sql).toContain("chr(10)");
  expect(q.sql).toContain("chr(8233)");
  expect(q.sql).not.toContain(line.fragment);
});
