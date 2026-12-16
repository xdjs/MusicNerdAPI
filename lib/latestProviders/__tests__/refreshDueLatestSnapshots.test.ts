import { beforeEach, expect, it, vi } from "vitest";
import { refreshDueLatestSnapshots } from "../refreshDueLatestSnapshots";

const m = vi.hoisted(() => ({ list: vi.fn(), fetch: vi.fn(), save: vi.fn() }));
vi.mock("../listDueLatestSnapshots", () => ({ listDueLatestSnapshots: m.list }));
vi.mock("../fetchLatestProviderItems", () => ({ fetchLatestProviderItems: m.fetch }));
vi.mock("../saveLatestSnapshot", () => ({ saveLatestSnapshot: m.save }));
const later = () => Date.now() + 50_000;
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  m.list.mockResolvedValue([
    { artistId: "a", accountId: "1" },
    { artistId: "b", accountId: "2" },
  ]);
  m.fetch.mockResolvedValue([]);
});

it("saves each artist due, including an empty catalog", async () => {
  expect(await refreshDueLatestSnapshots("deezer", later())).toBe(2);
  expect(m.save.mock.calls).toEqual([
    ["a", "deezer", "1", []],
    ["b", "deezer", "2", []],
  ]);
});
it("records one artist's failure and carries on", async () => {
  m.fetch.mockRejectedValueOnce({ latestPhase: "request", latestCode: "http_error", status: 404 });
  expect(await refreshDueLatestSnapshots("deezer", later())).toBe(2);
  expect(m.save.mock.calls[0]).toEqual(["a", "deezer", "1", null]);
});
it.each([
  { latestPhase: "request", status: 429 },
  { latestPhase: "token", latestCode: "missing_credentials" },
])("stops without marking anyone failed when the provider refuses us: %o", async error => {
  m.fetch.mockRejectedValue(error);
  expect(await refreshDueLatestSnapshots("spotify", later())).toBe(0);
  expect(m.fetch).toHaveBeenCalledTimes(1);
  expect(m.save).not.toHaveBeenCalled();
});
it("records items too big for the table as a failure instead of retrying them every tick", async () => {
  m.fetch.mockResolvedValueOnce([{ card: { text: "x".repeat(400_000) } }]);
  await refreshDueLatestSnapshots("deezer", later());
  expect(m.save.mock.calls[0]).toEqual(["a", "deezer", "1", null]);
});
it("starts nothing it may not finish", async () => {
  await refreshDueLatestSnapshots("deezer", Date.now() + 5_000);
  expect(m.fetch).not.toHaveBeenCalled();
});
