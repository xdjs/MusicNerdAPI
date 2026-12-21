import { beforeEach, expect, it, vi } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { addAppleLink } = await import("@/lib/recordings/addAppleLink");

beforeEach(() => execute.mockReset());

it("adds a link and nothing else: no update, an exclusion respected, lowest confidence", async () => {
  execute.mockResolvedValue([{ id: "m1" }]);
  expect(await addAppleLink("10000000-0000-4000-8000-000000000001", "222", "why")).toBe(true);
  const statement = JSON.stringify(execute.mock.calls[0][0]);
  expect(statement).toContain("on conflict do nothing");
  expect(statement).toContain("artist_mapping_exclusions");
  expect(statement).toContain("'low'::confidence_level");
  expect(statement).not.toMatch(/do update|update artist_id_mappings/i);
});

it("says nothing was added when the insert was skipped", async () => {
  execute.mockResolvedValue([]);
  expect(await addAppleLink("10000000-0000-4000-8000-000000000001", "222", "why")).toBe(false);
});
