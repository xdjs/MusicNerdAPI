import { it, expect, vi, beforeEach } from "vitest";
import { confirmArticle } from "../confirmArticle";
import type { Article, Topic } from "../types";
const m = vi.hoisted(() => ({ anchor: vi.fn(), judge: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/vault/buildArtistAnchor", () => ({ buildArtistAnchor: m.anchor }));
vi.mock("@/lib/relevance/judgeSourceRelevance", () => ({ judgeSourceRelevance: m.judge }));
vi.mock("../articleAccess", () => ({ articleAccess: m.access }));
const url = "https://press.example/artist",
  artist = { id: "a", name: "Solar Son" };
const body = "Solar Son recorded Blue Banners on their album Broken Bones. ".repeat(12);
const page: Article = {
  body,
  byline: null,
  title: "Solar Son",
  status: "ready",
  publishedAt: null,
  images: [],
  finalUrl: url,
};
const access = { approved: true, id: "v", hash: "h", text: body.slice(0, -1) };
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({ id: null });
  m.anchor.mockResolvedValue({
    topTracks: ["Blue Banners"],
    releases: ["Broken Bones"],
    catalog: ["Blue Banners", "Broken Bones"],
  });
  m.judge.mockResolvedValue(new Map([[url, "about-artist"]]));
});
it("trusts approved text only when the stored source is actually in the article", async () => {
  m.access.mockResolvedValueOnce(access);
  expect(await confirmArticle(artist, url, [], page)).toMatchObject({
    proof: "vault",
    vaultId: "v",
    vaultHash: "h",
  });
  expect(m.judge).not.toHaveBeenCalled();
  m.access.mockResolvedValueOnce(access);
  expect(
    await confirmArticle(artist, url, [], {
      ...page,
      body: "Solar Son sells amplifier cables.".repeat(20),
    }),
  ).toBeNull();
});
it("vetoes a namesake, a withdrawn source and an unrelated redirect", async () => {
  m.judge.mockResolvedValueOnce(new Map([[url, "lists-artist"]]));
  expect(await confirmArticle(artist, url, [], page)).toBeNull();
  m.access.mockResolvedValueOnce(null);
  expect(await confirmArticle(artist, url, [], page)).toBeNull();
  expect(
    await confirmArticle(artist, url, [], { ...page, finalUrl: "https://site.example/file.pdf" }),
  ).toBeNull();
  expect(m.judge).toHaveBeenCalledTimes(1);
});
it("matches titles only with proof of kind, catalog and article mention", async () => {
  const hints: Topic[] = [
    { kind: "track", name: "Blue Banners" },
    { kind: "album", name: "Broken Bones" },
    { kind: "album", name: "Blue Banners" },
    { kind: "track", name: "Solar Son" },
  ];
  expect(await confirmArticle(artist, url, hints, page)).toEqual({
    proof: "catalog",
    vaultId: null,
    vaultHash: null,
    subjects: hints.slice(0, 2),
  });
});
it("does not borrow trust from a URL without matching text", async () => {
  m.access.mockResolvedValueOnce({ ...access, text: "Introduction" });
  expect(await confirmArticle(artist, url, [], page)).toBeNull();
});
