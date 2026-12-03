import { describe, it, expect, vi, beforeEach } from "vitest";

const mock = vi.hoisted(() => ({ preview: vi.fn(), insert: vi.fn() }));
vi.mock("@/lib/pages/fetchLinkPreview", () => ({ fetchLinkPreview: mock.preview }));
vi.mock("@/lib/vault/insertVaultSource", () => ({ insertVaultSource: mock.insert }));
const { insertEditorVaultSource } = await import("@/lib/vaultSources/insertEditorVaultSource");

const url = "https://pitchfork.com/reviews/x";

beforeEach(() => {
  vi.clearAllMocks();
  mock.preview.mockResolvedValue({ title: null, imageUrl: null });
  mock.insert.mockImplementation(async (data: object) => ({ id: "s1", ...data }));
});

describe("insertEditorVaultSource", () => {
  it("saves a pending source attributed to the editor, under the claim read first", async () => {
    expect(await insertEditorVaultSource("a1", url, "u1", "c1")).toMatchObject({ id: "s1" });
    expect(mock.insert).toHaveBeenCalledWith(
      {
        artistId: "a1",
        url,
        title: "Source from pitchfork.com",
        ogImage: null,
        type: "review",
        status: "pending",
      },
      { userId: "u1", trigger: "editor_source", approveIfTrusted: true },
      { userId: "u1", expectedClaimId: "c1" },
    );
  });

  it("uses the page's preview title and image", async () => {
    mock.preview.mockResolvedValueOnce({ title: "A review", imageUrl: "https://img.test/a.jpg" });
    await insertEditorVaultSource("a1", url, "u1", "c1");
    expect(mock.insert.mock.calls[0][0]).toMatchObject({
      title: "A review",
      ogImage: "https://img.test/a.jpg",
    });
  });
});
