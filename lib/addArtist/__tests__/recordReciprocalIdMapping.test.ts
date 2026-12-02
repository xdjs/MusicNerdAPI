import { describe, it, expect, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { recordReciprocalIdMapping } from "@/lib/addArtist/recordReciprocalIdMapping";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import type { TransactionDb } from "@/lib/ownership/types";

describe("recordReciprocalIdMapping", () => {
  it("records the Deezer id with its Wikidata provenance", async () => {
    const execute = vi.fn(async (_q: SQL) => []);
    await recordReciprocalIdMapping(
      { execute } as unknown as TransactionDb,
      "a1",
      "399",
      { platform: "deezer", platformId: "399", source: "wikidata", wikidataId: "Q44190" },
      "Radiohead",
    );
    const { text, params } = renderSql(execute.mock.calls[0][0]);
    expect(text).toContain("INSERT INTO artist_id_mappings");
    expect(params).toEqual(expect.arrayContaining(["a1", "399", "wikidata"]));
    expect(
      params.find(
        p => typeof p === "string" && p.includes("links Spotify and Deezer for Radiohead"),
      ),
    ).toBeTruthy();
  });
});
