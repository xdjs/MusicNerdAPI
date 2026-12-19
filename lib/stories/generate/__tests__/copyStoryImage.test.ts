import sharp from "sharp";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const uploadStorageObject = vi.hoisted(() => vi.fn());
vi.mock("@/lib/storage/uploadStorageObject", () => ({ uploadStorageObject }));
const { copyStoryImage } = await import("@/lib/stories/generate/copyStoryImage");

const fetchMock = vi.fn();
const image = (type: string, bytes: number) =>
  new Response(new Uint8Array(bytes), { headers: { "content-type": type } });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SUPABASE_URL", "https://s.example");
  fetchMock.mockReset();
  uploadStorageObject.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("copyStoryImage", () => {
  it("copies a photo into the vault bucket under stories/", async () => {
    fetchMock.mockResolvedValue(image("image/jpeg; charset=x", 20_000));
    const url = await copyStoryImage("https://p.com/a.jpg", "a1");
    expect(url).toMatch(
      /^https:\/\/s\.example\/storage\/v1\/object\/public\/vault-files\/stories\/a1\/[0-9a-f]{24}\.jpg$/,
    );
    expect(uploadStorageObject.mock.calls[0][3]).toMatchObject({
      contentType: "image/jpeg",
      upsert: true,
    });
  });

  it("is null for a non-image, an icon-sized file, or a failure", async () => {
    fetchMock.mockResolvedValueOnce(image("text/html", 20_000));
    expect(await copyStoryImage("https://p.com/a", "a1")).toBeNull();
    fetchMock.mockResolvedValueOnce(image("image/png", 100));
    expect(await copyStoryImage("https://p.com/a.png", "a1")).toBeNull();
    fetchMock.mockRejectedValueOnce(new Error("down"));
    expect(await copyStoryImage("https://p.com/a.png", "a1")).toBeNull();
    expect(uploadStorageObject).not.toHaveBeenCalled();
  });

  it("is null for a nearly black image, however large its file", async () => {
    const dark = await sharp({
      create: { width: 1024, height: 533, channels: 3, background: { r: 6, g: 16, b: 24 } },
    })
      .png({ compressionLevel: 0 })
      .toBuffer();
    expect(dark.length).toBeGreaterThan(5_000);
    fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array(dark), { headers: { "content-type": "image/png" } }),
    );
    expect(await copyStoryImage("https://p.com/share.png", "a1")).toBeNull();
    expect(uploadStorageObject).not.toHaveBeenCalled();
  });

  it("skips a site's logo without fetching it", async () => {
    expect(await copyStoryImage("https://p.com/peace-and-rhythm-logo-meta.png", "a1")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
