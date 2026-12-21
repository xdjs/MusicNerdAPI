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

  it("reads a song under its decorated or undecorated title, and saves under the title given", () => {
    const scope = storyScopeOf("a1", { track: "Remind Me to Forget (feat. Miguel)", album: null });
    const read = renderSql(sql`select 1 from stories where ${scope.visible}`);
    expect(read.text).toMatch(/track_key in \(\$2, \$3\) or [\s\S]* = \$4\)$/);
    expect(read.params.slice(1)).toEqual([
      "remind me to forget (feat. miguel)",
      "remind me to forget",
      // The title as a listener says it: what another service's spelling is matched on.
      "remind me to forget",
    ]);
    expect(renderSql(sql`select 1 from stories where ${scope.where}`).text).toMatch(
      /track_key = \$2$/,
    );
    // Another service's spelling of the same title reads the same stories; a save is exact.
    const and = storyScopeOf("a1", { track: "Peaches and Cream", album: null });
    expect(renderSql(sql`${and.visible}`).params.at(-1)).toBe("peaches and cream");
    const amp = storyScopeOf("a1", { track: "Peaches & Cream (feat. P. Diddy)", album: null });
    expect(renderSql(sql`${amp.visible}`).params.at(-1)).toBe("peaches and cream");
    expect(renderSql(sql`${amp.where}`).params.at(-1)).toBe("peaches & cream (feat. p. diddy)");
  });
});
