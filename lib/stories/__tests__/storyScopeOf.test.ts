import { describe, it, expect } from "vitest";
import { sql } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { storyScopeOf } from "@/lib/stories/storyScopeOf";

const COLUMNS = "artist_id, track_title, track_key, album_title, album_key";
const render = (scope: ReturnType<typeof storyScopeOf>) =>
  renderSql(
    sql`insert into stories (${scope.columns}) values (${scope.values}) where ${scope.where}`,
  );

describe("storyScopeOf (one stories table)", () => {
  it("scopes artist stories to the artist, with no track or album", () => {
    const { text, params } = render(storyScopeOf("a1", { track: null, album: null }));
    expect(text).toBe(
      `insert into stories (${COLUMNS}) values ($1::uuid, $2, $3, $4, $5) where artist_id = $6::uuid and track_key is null and album_key is null`,
    );
    expect(params).toEqual(["a1", null, null, null, null, "a1"]);
  });

  it("scopes album stories to the artist and the album's key, with no track", () => {
    const scope = storyScopeOf("a1", { track: null, album: "Puerta del Sur" });
    expect(scope.level).toBe("album");
    const { text, params } = render(scope);
    expect(text).toMatch(
      /where artist_id = \$\d::uuid and track_key is null and album_key = \$\d$/,
    );
    expect(params).toEqual([
      "a1",
      null,
      null,
      "Puerta del Sur",
      "puerta del sur",
      "a1",
      "puerta del sur",
    ]);
  });

  it("scopes track stories to the artist and the track's key, keeping the album as context", () => {
    const scope = storyScopeOf("a1", { track: "Bilongo", album: "Puerta del Sur" });
    expect(scope.level).toBe("track");
    const { text, params } = render(scope);
    expect(text).toMatch(/where artist_id = \$\d::uuid and track_key = \$\d$/);
    expect(params).toEqual([
      "a1",
      "Bilongo",
      "bilongo",
      "Puerta del Sur",
      "puerta del sur",
      "a1",
      "bilongo",
    ]);
  });

  it("has no table to choose: every level is the stories table", () => {
    expect(storyScopeOf("a1", { track: null, album: null })).not.toHaveProperty("table");
  });
});
