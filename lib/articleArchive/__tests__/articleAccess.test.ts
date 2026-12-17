import { it, expect, vi } from "vitest";
import { articleAccess } from "../articleAccess";
import { PgDialect } from "drizzle-orm/pg-core";
const url = "https://example.org/profile";
it("checks requested and resolved URLs including private records and pending moderation", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ allowed: false }]);
  expect(await articleAccess({ execute }, "a", url)).toBeNull();
  expect(await articleAccess({ execute }, "a", url, url + "/moved")).toBeNull();
  const q = new PgDialect().sqlToQuery(execute.mock.calls[1][0]);
  expect(q.params).toContain(url + "/moved");
  for (const word of [
    "publication",
    "curation",
    "artist_vault_sources",
    "file_path",
    "origin",
    "content_type",
  ])
    expect(q.sql).toContain(word);
});
