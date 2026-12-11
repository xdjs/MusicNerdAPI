import { expect, it } from "vitest";
import { planArtistResearchQueries } from "../planArtistResearchQueries";

it.each([
  ["Cherele", "TALE OF AN UNDERDOG"],
  ["Bio Ritmo", "Salsa System"],
  ["Hazelgrove", "4 PM"],
])("uses one known release at a time for %s and separates link queries", (name, release) => {
  const plan = planArtistResearchQueries({ name, releases: [release, "Second release"] });
  expect(plan).toHaveLength(5);
  expect(plan.find(q => q.lane === "links")?.query).toContain("official website");
  expect(plan.some(q => q.lane === "lore" && q.query.includes(`"${release}" interview`))).toBe(
    true,
  );
  expect(
    plan.filter(q => q.query.includes('"' + release + '"') && q.query.includes('"Second release"')),
  ).toEqual([]);
});

it("prefers corroborated handles and never asks for bare initials", () => {
  const plan = planArtistResearchQueries({
    name: "TK",
    releases: ["ANIMAL"],
    handles: ["tkthelegend", "TKtheLegend"],
  });
  expect(plan.some(q => q.query.includes('"TK the Legend" "ANIMAL"'))).toBe(true);
  expect(plan.some(q => q.query.includes('"tkthelegend"'))).toBe(true);
  expect(plan.some(q => q.query === "TK" || q.query.startsWith('"TK"'))).toBe(false);
});

it("does not make up a city or trust a single uncorroborated handle", () => {
  const queries = planArtistResearchQueries({ name: "TK", releases: [], handles: ["tkfanclub"] });
  expect(queries.flatMap(x => x.query).join(" ")).not.toContain("tkfanclub");
  expect(queries.some(x => x.query.includes("podcast"))).toBe(true);
});
