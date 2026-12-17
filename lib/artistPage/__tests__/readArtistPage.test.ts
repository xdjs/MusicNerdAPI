import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  claim: vi.fn(),
  links: vi.fn(),
  sources: vi.fn(),
  ids: vi.fn(),
  hidden: vi.fn(),
  bio: vi.fn(),
  portrait: vi.fn(),
  conflicts: vi.fn(),
  about: vi.fn(),
}));
vi.mock("@/lib/artistViewer/findActiveClaim", () => ({ findActiveClaim: m.claim }));
vi.mock("@/lib/artists/getArtistLinks", () => ({ getArtistLinks: m.links }));
vi.mock("@/lib/vault/getVaultSourcesByStatus", () => ({ getVaultSourcesByStatus: m.sources }));
vi.mock("@/lib/artistPage/getPublicSourceIds", () => ({ getPublicSourceIds: m.ids }));
vi.mock("@/lib/links/getHiddenLinkSourceIds", () => ({ getHiddenLinkSourceIds: m.hidden }));
vi.mock("@/lib/bio/getPublicSavedBio", () => ({ getPublicSavedBio: m.bio }));
vi.mock("@/lib/artistPage/getArtistPortrait", () => ({ getArtistPortrait: m.portrait }));
vi.mock("@/lib/musicLinks/getConflictingMusicSourceIds", () => ({
  getConflictingMusicSourceIds: m.conflicts,
}));
vi.mock("@/lib/bio/getPublicArtistAbout", () => ({ getPublicArtistAbout: m.about }));
const { readArtistPage } = await import("@/lib/artistPage/readArtistPage");

const artist = { id: "a1", name: "Artist", bio: "private draft", addedBy: "u1" } as never;
const about = { bio: "Directory About", kind: "researched", sources: [] };
beforeEach(() => {
  vi.clearAllMocks();
  m.claim.mockResolvedValue(undefined);
  m.links.mockResolvedValue([]);
  m.sources.mockResolvedValue([]);
  m.ids.mockResolvedValue(new Set());
  m.hidden.mockResolvedValue(["s1", "s2"]);
  m.bio.mockResolvedValue(null);
  m.portrait.mockResolvedValue(null);
  m.conflicts.mockResolvedValue(["s1"]);
  m.about.mockResolvedValue(about);
});

it("shows the directory About on an unclaimed artist, never the stored bio", async () => {
  const page = await readArtistPage(artist);
  expect(page).toMatchObject({ claimStatus: null, about, artist: { bio: "Directory About" } });
  expect(JSON.stringify(page)).not.toContain("private draft");
  expect(page.artist).not.toHaveProperty("addedBy");
  expect(page.hiddenLinkSourceIds).toEqual(["s1", "s2"]);
  expect(page.linkRevision).toMatch(/^[0-9a-f]{64}$/);
});

it("prefers the saved public bio", async () => {
  m.bio.mockResolvedValue("Saved bio");
  expect(await readArtistPage(artist)).toMatchObject({ about: null, artist: { bio: "Saved bio" } });
});

it("has no directory About once the claim is approved", async () => {
  m.claim.mockResolvedValue({ status: "approved" });
  const page = await readArtistPage(artist);
  expect(page).toMatchObject({ claimStatus: "approved", about: null, artist: { bio: null } });
  expect(m.about).not.toHaveBeenCalled();
});

it("reads sources strictly and passes a failed read on", async () => {
  m.claim.mockRejectedValue(new Error("pool"));
  await expect(readArtistPage(artist)).rejects.toThrow("pool");
  expect(m.sources).toHaveBeenCalledWith("a1", "approved", true);
});
