import { beforeEach, expect, it, vi } from "vitest";

const list = vi.hoisted(() => vi.fn());
vi.mock("@/lib/artistDirectory/listDirectory", () => ({ listDirectory: list }));
const { getDirectoryHandler } = await import("@/lib/artistDirectory/getDirectoryHandler");
const run = (query = "") =>
  getDirectoryHandler(new Request(`https://api.test/api/artists/directory${query}`));
beforeEach(() => vi.clearAllMocks());

it("returns the page in the envelope", async () => {
  list.mockResolvedValue({ total: 1, artists: [] });
  const response = await run("?limit=5&offset=10");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok", total: 1, artists: [] });
  expect(list).toHaveBeenCalledWith(5, 10);
});

it("rejects bad paging without a read", async () => {
  expect((await run("?limit=0")).status).toBe(400);
  expect(list).not.toHaveBeenCalled();
});

it("is a 503 when the list can't be read", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  list.mockRejectedValue(new Error("secret SQL"));
  const response = await run();
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  log.mockRestore();
});
