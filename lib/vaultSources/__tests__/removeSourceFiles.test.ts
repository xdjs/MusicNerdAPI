import { beforeEach, expect, it, vi } from "vitest";

const remove = vi.hoisted(() => vi.fn());
vi.mock("@/lib/storage/removeObjects", () => ({ removeObjects: remove }));
const { removeSourceFiles } = await import("@/lib/vaultSources/removeSourceFiles");
beforeEach(() => vi.clearAllMocks());

it("deletes the artist's uploaded files in one request", async () => {
  await removeSourceFiles("a1", [
    { filePath: "a1/one.pdf" },
    { filePath: null },
    { filePath: "a1/two.mp3" },
  ]);
  expect(remove).toHaveBeenCalledExactlyOnceWith("vault-files", ["a1/one.pdf", "a1/two.mp3"]);
});

it("asks storage nothing for web pages or files outside the artist's folder", async () => {
  await removeSourceFiles("a1", [{ filePath: null }, { filePath: "a2/other.pdf" }]);
  expect(remove).not.toHaveBeenCalled();
});

it("logs, and doesn't throw, when storage refuses", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  remove.mockRejectedValue(new Error("HTTP 500"));
  await expect(removeSourceFiles("a1", [{ filePath: "a1/one.pdf" }])).resolves.toBeUndefined();
  expect(log).toHaveBeenCalled();
  log.mockRestore();
});
