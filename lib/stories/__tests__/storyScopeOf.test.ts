import { describe, it, expect } from "vitest";
import { sql } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { storyScopeOf } from "@/lib/stories/storyScopeOf";

const render = (scope: ReturnType<typeof storyScopeOf>) =>
  renderSql(
    sql`insert into ${scope.table} (${scope.columns}) values (${scope.values}) where ${scope.where}`,
  );

describe("storyScopeOf", () => {
  it("scopes artist stories to the artist", () => {
    const { text, params } = render(storyScopeOf("a1", { track: null, album: null }));
    expect(text).toBe(
      "insert into artist_stories (artist_id) values ($1::uuid) where artist_id = $2::uuid",
    );
    expect(params).toEqual(["a1", "a1"]);
  });

  it("scopes album stories to the artist and the album's key", () => {
    const scope = storyScopeOf("a1", { track: null, album: "Puerta del Sur" });
    expect(scope.level).toBe("album");
    const { text, params } = render(scope);
    expect(text).toMatch(/^insert into album_stories \(artist_id, album_title, album_key\)/);
    expect(text).toMatch(/where artist_id = \$\d::uuid and album_key = \$\d$/);
    expect(params).toEqual(["a1", "Puerta del Sur", "puerta del sur", "a1", "puerta del sur"]);
  });

  it("scopes track stories to the artist and the track's key, keeping the album as context", () => {
    const scope = storyScopeOf("a1", { track: "Bilongo", album: "Puerta del Sur" });
    expect(scope.level).toBe("track");
    const { text, params } = render(scope);
    expect(text).toMatch(
      /^insert into track_stories \(artist_id, track_title, track_key, album_title\)/,
    );
    expect(text).toMatch(/and track_key = \$\d$/);
    expect(params).toEqual(["a1", "Bilongo", "bilongo", "Puerta del Sur", "a1", "bilongo"]);
  });
});
