import { beforeEach, expect, it, vi } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { artistsByPlatformIds } = await import("@/lib/recordings/artistsByPlatformIds");

const mn = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const row = (pid: string, n: number) => ({
  pid,
  id: mn(n),
  name: "A" + n,
  spotify: null,
  deezer: pid,
});
beforeEach(() => execute.mockReset());

it("finds the artist for each ID, and asks nothing for no IDs", async () => {
  expect((await artistsByPlatformIds("deezer", [])).size).toBe(0);
  expect(execute).not.toHaveBeenCalled();
  execute.mockResolvedValue([row("5", 1), row("7", 2)]);
  const found = await artistsByPlatformIds("deezer", ["5", "6", "7"]);
  expect([...found.keys()]).toEqual(["5", "7"]);
  expect(found.get("5")).toEqual({ id: mn(1), name: "A1", spotify: null, deezer: "5" });
});

it("names nobody for an ID two artists hold", async () => {
  execute.mockResolvedValue([row("5", 1), row("5", 2), row("7", 3)]);
  expect([...(await artistsByPlatformIds("apple_music", ["5", "7"])).keys()]).toEqual(["7"]);
});
