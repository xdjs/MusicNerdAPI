import { it, expect, vi, beforeEach } from "vitest";
import { advanceArticleArchive } from "../advanceArticleArchive";
const m = vi.hoisted(() => ({
  claim: vi.fn(),
  artist: vi.fn(),
  access: vi.fn(),
  execute: vi.fn(),
  read: vi.fn(),
  confirm: vi.fn(),
  images: vi.fn(),
  save: vi.fn(),
}));
vi.mock("../claimArticle", () => ({ claimArticle: m.claim }));
vi.mock("@/lib/db/db", () => ({ db: { execute: m.execute } }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("../articleAccess", () => ({ articleAccess: m.access }));
vi.mock("../fetchArticle", () => ({ fetchArticle: m.read }));
vi.mock("../confirmArticle", () => ({ confirmArticle: m.confirm }));
vi.mock("../archiveImages", () => ({ archiveImages: m.images }));
vi.mock("../saveArticle", () => ({ saveArticle: m.save }));
const job = {
  id: "j",
  lease: "l",
  artistId: "a",
  url: "https://press.example/news",
  requested: [],
};
const page = { status: "ready", title: "Article" },
  proof = { proof: "catalog", subjects: [] };
const tick = () => advanceArticleArchive(Date.now() + 55000);
beforeEach(() => {
  vi.clearAllMocks();
  m.claim.mockResolvedValue(job);
  m.artist.mockResolvedValue({ name: "South", id: "a" });
  m.access.mockResolvedValue({});
  m.read.mockResolvedValue(page);
  m.confirm.mockResolvedValue(proof);
  m.save.mockResolvedValue(true);
  m.images.mockResolvedValue([]);
  m.execute.mockResolvedValue([]);
});
it("does not compete for the last few seconds of a research tick", async () => {
  await advanceArticleArchive(Date.now() + 5000);
  expect(m.claim).not.toHaveBeenCalled();
});
it("isolates a missing migration from existing jobs", async () => {
  m.claim.mockRejectedValueOnce(Error("missing"));
  await tick();
  expect(m.read).not.toHaveBeenCalled();
});
it("checks privacy before any download", async () => {
  m.access.mockResolvedValueOnce(null);
  await tick();
  expect(m.read).not.toHaveBeenCalled();
  expect(m.execute).toHaveBeenCalledTimes(1);
});
it("does not retain unconfirmed text or images", async () => {
  m.confirm.mockResolvedValueOnce(null);
  await tick();
  expect(m.images).not.toHaveBeenCalled();
  expect(m.save).not.toHaveBeenCalled();
  expect(m.execute).toHaveBeenCalledTimes(1);
});
it("stores the confirmed article and its relevant images in the same transaction", async () => {
  await tick();
  expect(m.claim).toHaveBeenCalledTimes(1);
  expect(m.save).toHaveBeenCalledWith(job, page, proof, []);
});
it("makes a transport failure retryable without saving a partial article", async () => {
  m.read.mockRejectedValueOnce(Error("timeout"));
  await tick();
  expect(m.save).not.toHaveBeenCalled();
  expect(m.execute).toHaveBeenCalledTimes(1);
});
