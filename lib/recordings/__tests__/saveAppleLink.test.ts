import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ owner: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/recordings/appleSongOwner", () => ({ appleSongOwner: m.owner }));
vi.mock("@/lib/mcp/resolveArtistMapping", () => ({ resolveArtistMapping: m.save }));
const { saveAppleLink } = await import("@/lib/recordings/saveAppleLink");

const pete = { id: "a1", name: "Pete Rango", spotify: null, deezer: "94933462" };
const recording = { title: "rush", artists: [pete], via: "deezer" as const };
const apple = { song: "111", artist: "222", storefront: "us" };
const ISRC = "NL8RL2622115";

beforeEach(() => {
  m.owner
    .mockReset()
    .mockResolvedValue({ artistId: "222", title: "Rush (Remastered)", artistName: "pete rango" });
  m.save.mockReset().mockResolvedValue({ created: true, updated: false, skipped: false });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

it("saves the Apple Music link when Apple's own record agrees on artist, title and name", async () => {
  expect(await saveAppleLink(recording, ISRC, apple)).toBe(true);
  expect(m.owner).toHaveBeenCalledWith("111", "us");
  expect(m.save).toHaveBeenCalledWith(
    expect.objectContaining({
      artistId: "a1",
      platform: "apple_music",
      platformId: "222",
      confidence: "medium",
      source: "recording",
    }),
  );
});

it("saves nothing on any doubt", async () => {
  const other = { ...pete, id: "a2", name: "Parris Pierce" };
  // A shared credit: which Apple artist is which is not certain.
  expect(await saveAppleLink({ ...recording, artists: [pete, other] }, ISRC, apple)).toBe(false);
  expect(m.owner).not.toHaveBeenCalled();
  for (const owner of [
    null,
    { artistId: "999", title: "rush", artistName: "Pete Rango" },
    { artistId: "222", title: "Hurry", artistName: "Pete Rango" },
    { artistId: "222", title: "rush", artistName: "Someone Else" },
  ]) {
    m.owner.mockResolvedValue(owner);
    expect(await saveAppleLink(recording, ISRC, apple)).toBe(false);
  }
  expect(m.save).not.toHaveBeenCalled();
});

it("leaves a conflict for a person, and says a weaker link was not saved", async () => {
  m.save.mockRejectedValue(new Error("already owned by a different artist"));
  expect(await saveAppleLink(recording, ISRC, apple)).toBe(false);
  m.save.mockResolvedValue({ created: false, updated: false, skipped: true });
  expect(await saveAppleLink(recording, ISRC, apple)).toBe(false);
});
