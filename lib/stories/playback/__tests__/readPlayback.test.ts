import { expect, it, vi } from "vitest";
import { readPlayback } from "../readPlayback";
import { playbackSchema } from "../schemas";
import { artistId } from "./fixture";
const transaction = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { transaction } }));

it("pins identity, inventory and current publications to one read-only snapshot", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce([{ artistId, confidence: "high", conflict: false }])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([]);
  transaction.mockImplementationOnce(async fn => fn({ execute }));
  expect(
    await readPlayback(playbackSchema.parse({ artist: { provider: "musicnerd", id: artistId } })),
  ).toMatchObject({ match: "artist", stories: [] });
  expect(transaction.mock.calls[0][1]).toEqual({
    isolationLevel: "repeatable read",
    accessMode: "read only",
  });
  expect(execute).toHaveBeenCalledTimes(3);
});
