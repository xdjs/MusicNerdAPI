import { it, expect, vi } from "vitest";
import { artistStoryHistory } from "../artistStoryHistory";
const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
it("ignores malformed receipt data and keeps only typed public copy", async () => {
  const past = { headline: "Old headline", text: "Old copy" };
  execute.mockResolvedValue([
    { ...past, proof: null, secret: "never" },
    { headline: 4, text: null },
    { ...past, proof: 23 },
  ]);
  const items = await artistStoryHistory("id");
  expect(items).toEqual([past, past]);
});
