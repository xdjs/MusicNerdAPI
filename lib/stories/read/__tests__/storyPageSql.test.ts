import { it, expect } from "vitest";
import { sql } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { storyPageSql } from "../storyPageSql";
it("uses a parameterized page key, drops campaign tags and preserves other query values", () => {
  const raw = "https://press.example/a?id=12&utm_source=artist#early";
  const key = renderSql(storyPageSql(sql`${raw}::text`));
  expect(key.text).not.toContain(raw);
  expect(key.params).toContain(raw);
  expect(key.text).toContain("utm_");
  expect(key.text).toContain("order by");
});
