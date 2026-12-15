import { describe, it, expect, vi, beforeEach } from "vitest";
import { GOOD_BODY, goodPage, hit, searchRun } from "@/lib/vault/__tests__/searchRun";

vi.mock("@/lib/identity/nameIsAmbiguousInDirectory", () => ({
  nameIsAmbiguousInDirectory: vi.fn(async () => false),
}));

const { insertVaultSource } = vi.hoisted(() => ({
  insertVaultSource: vi.fn(),
}));
vi.mock("@/lib/vault/insertVaultSource", () => ({ insertVaultSource }));
const { saveCandidateSource } = await import("@/lib/vault/saveCandidateSource");

beforeEach(() => {
  insertVaultSource.mockReset().mockImplementation(async row => ({ id: "s1", url: row.url }));
});
const save = (
  run: ReturnType<typeof searchRun>,
  url: string,
  page: object,
  verdict = "undecided",
  title?: string,
) => saveCandidateSource(run, { result: hit(url, title), page: page as never }, verdict as never);

describe("saveCandidateSource", () => {
  it("passes private eligibility only after affirmative identity and readable text", async () => {
    await save(searchRun(), "https://example.com/a", goodPage, "about-artist");
    expect(insertVaultSource.mock.calls.at(-1)![0]).toMatchObject({
      identityAssessed: true,
      status: "pending",
    });
    await save(searchRun(), "https://example.com/b", goodPage, "undecided");
    expect(insertVaultSource.mock.calls.at(-1)![0]).toMatchObject({
      identityAssessed: false,
      status: "pending",
    });
    await save(
      searchRun(),
      "https://example.com/c",
      { title: "A Grimes Interview", extractedText: null, status: 403 },
      "about-artist",
    );
    expect(insertVaultSource.mock.calls.at(-1)![0]).toMatchObject({
      identityAssessed: false,
      status: "pending",
    });
  });

  it("stores a verified page with the page's own content", async () => {
    const run = searchRun();
    await save(
      run,
      "https://example.com/a",
      {
        ...goodPage,
        publishedAt: "2019-01-10",
        ogImage: "i",
      },
      "about-artist",
    );
    expect(insertVaultSource).toHaveBeenCalledWith(
      expect.objectContaining({
        artistId: "a1",
        url: "https://example.com/a",
        title: "A",
        snippet: "s",
        type: "article",
        status: "pending",
        extractedText: GOOD_BODY,
        ogImage: "i",
        publishedAt: "2019-01-10",
      }),
    );
    expect(run.saved).toHaveLength(1);
  });

  it("keeps a bot-blocked page as an uncitable lead", async () => {
    await save(searchRun(), "https://example.com/blocked", {
      title: "",
      extractedText: null,
      status: 403,
    });
    expect(insertVaultSource.mock.calls[0][0]).toMatchObject({
      extractedText: null,
      title: "A Grimes Interview",
    });
  });

  it("drops a dead page, an XML document, and an unreadable page whose title is someone else", async () => {
    const run = searchRun();
    await save(run, "https://example.com/gone", { title: "", extractedText: null, status: 404 });
    await save(run, "https://example.com/x", {
      ...goodPage,
      fullText: '<?xml version="1.0"?><rss/>',
    });
    await save(
      run,
      "https://blogcritics.org/pete-seeger",
      { title: "", extractedText: "", status: 403 },
      "undecided",
      "Music Review: Pete Seeger",
    );
    expect(insertVaultSource).not.toHaveBeenCalled();
    expect(run.counts.dropped).toBe(3);
  });

  it("demotes a namesake to a lead unless the judge affirmed it", async () => {
    const RAPPER = "Dave talks about his song Black and growing up in south London. ".repeat(20);
    const page = {
      title: "Dave",
      snippet: "s",
      extractedText: RAPPER,
      fullText: RAPPER,
      status: 200,
    };
    const run = searchRun({ artistName: "Black Dave" });
    await save(run, "https://theguardian.com/dave", page);
    expect(insertVaultSource.mock.calls[0][0].extractedText).toBeNull();
    await save(run, "https://theguardian.com/dave2", page, "about-artist");
    expect(insertVaultSource.mock.calls[1][0].extractedText).toBe(RAPPER);
  });

  it("stops without inserting when out of time, and rethrows a failed write for a durable run", async () => {
    expect(
      await save(searchRun({ deadline: Date.now() - 1 }), "https://example.com/a", goodPage),
    ).toBe("stop");
    expect(insertVaultSource).not.toHaveBeenCalled();
    insertVaultSource.mockRejectedValue(new Error("source database unavailable"));
    await expect(
      save(searchRun({ requireComplete: true }), "https://example.com/a", goodPage),
    ).rejects.toThrow("source database unavailable");
    await expect(save(searchRun(), "https://example.com/a", goodPage)).resolves.toBeUndefined();
  });
});

it("routes a verified catalog artist/release page as music and never trusts a title-only catalog lead", async () => {
  await save(searchRun(), "https://www.beatport.com/artist/grimes/123", goodPage, "about-artist");
  expect(insertVaultSource).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: "music", status: "pending" }),
  );
  await save(
    searchRun(),
    "https://music.apple.com/us/album/a-record/456",
    goodPage,
    "about-artist",
  );
  expect(insertVaultSource).toHaveBeenLastCalledWith(expect.objectContaining({ type: "music" }));
  insertVaultSource.mockClear();
  await save(searchRun(), "https://music.apple.com/us/artist/grimes/123", goodPage, "undecided");
  expect(insertVaultSource).not.toHaveBeenCalled();
});
it("uses website for the verified artist homepage and data for Discogs releases", async () => {
  const run = searchRun({ artist: { spotify: "spotify-id" } });
  const page = { ...goodPage, outboundLinks: ["https://open.spotify.com/artist/spotify-id"] };
  await save(run, "https://grimes.com/", page, "about-artist");
  expect(insertVaultSource).toHaveBeenLastCalledWith(
    expect.objectContaining({
      type: "website",
      status: "pending",
    }),
  );
  await save(run, "https://grimes.com/interviews", page, "about-artist");
  expect(insertVaultSource).toHaveBeenLastCalledWith(expect.objectContaining({ type: "article" }));
  await save(run, "https://grimes.com/", goodPage, "about-artist");
  expect(insertVaultSource).toHaveBeenLastCalledWith(expect.objectContaining({ type: "article" }));
  await save(searchRun(), "https://www.discogs.com/master/123-record", goodPage, "about-artist");
  expect(insertVaultSource).toHaveBeenLastCalledWith(expect.objectContaining({ type: "data" }));
});

it.each(["undecided", undefined] as const)(
  "retains no verified text for unresolved namesakes (%s)",
  async verdict => {
    const body = "Jamie Duffy performed with Acumen Nation in Chicago. ".repeat(20);
    const run = searchRun({ artistName: "Jamie Duffy" });
    await saveCandidateSource(
      run,
      {
        result: hit("https://example.com/chicago", "Jamie Duffy interview"),
        page: { title: "Jamie Duffy interview", status: 200, extractedText: body, fullText: body },
      },
      verdict,
    );
    expect(insertVaultSource).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "pending",
        extractedText: null,
        identityAssessed: false,
      }),
    );
  },
);

it("queues a verified publisher's primary video once, without text or citation eligibility", async () => {
  const { isCitableSource } = await import("@/lib/sources/isCitableSource");
  const url = "https://www.youtube.com/watch?v=G81EtsIxsew";
  const videoPage = { ...goodPage, publisherVideo: { title: "Interview with Grimes", url } };
  const run = searchRun();
  await save(run, "https://publisher.example/interviews/grimes", videoPage, "about-artist");
  await save(run, "https://publisher.example/interviews/grimes2", videoPage, "about-artist");
  const videos = insertVaultSource.mock.calls
    .map(([row]) => row)
    .filter(row => row.type === "video");
  expect(videos).toHaveLength(1);
  expect(videos[0]).toMatchObject({ url, status: "pending", extractedText: null });
  expect(isCitableSource({ ...videos[0], status: "approved" })).toBe(false);
});

it("does not queue embeds from uncertain titles or cases already seen or rejected", async () => {
  const url = "https://www.youtube.com/watch?v=G81EtsIxsew";
  const videoPage = { ...goodPage, publisherVideo: { title: "Interview with Grimes", url } };
  await save(searchRun(), "https://publisher.example/interviews/grimes", videoPage, "undecided");
  await save(
    searchRun({ existingUrls: new Set(["youtube.com/watch?v=G81EtsIxsew"]) }),
    "https://publisher.example/interviews/grimes",
    videoPage,
    "about-artist",
  );
  await save(
    searchRun(),
    "https://publisher.example/interviews/grimes",
    { ...videoPage, publisherVideo: { title: "Interview with a namesake", url } },
    "about-artist",
  );
  expect(insertVaultSource.mock.calls.map(([row]) => row.type)).not.toContain("video");
});
