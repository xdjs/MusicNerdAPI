import { describe, it, expect, vi, beforeEach } from "vitest";
import { goodPage, hit, searchRun } from "@/lib/vault/__tests__/searchRun";

const { accountMatchFor, adoptJudgedAccount, saveCandidateSource } = vi.hoisted(() => ({
  accountMatchFor: vi.fn(),
  adoptJudgedAccount: vi.fn(async () => false),
  saveCandidateSource: vi.fn(async () => undefined),
}));
vi.mock("@/lib/vault/accountMatchFor", () => ({ accountMatchFor }));
vi.mock("@/lib/vault/adoptJudgedAccount", () => ({ adoptJudgedAccount }));
vi.mock("@/lib/vault/saveCandidateSource", () => ({ saveCandidateSource }));
const { fetchPageContent } = vi.hoisted(() => ({ fetchPageContent: vi.fn() }));
vi.mock("@/lib/pages/fetchPageContent", () => ({ fetchPageContent }));
const { readCandidates } = await import("@/lib/vault/readCandidates");
const { fileCandidate } = await import("@/lib/vault/fileCandidate");

const none = { match: null, isAccountUrl: false };
beforeEach(() => {
  accountMatchFor.mockReset().mockResolvedValue(none);
  adoptJudgedAccount.mockReset().mockResolvedValue(false);
  saveCandidateSource.mockReset().mockResolvedValue(undefined);
});
const file = (
  run: ReturnType<typeof searchRun>,
  url: string,
  page: object,
  verdict = "undecided",
) =>
  fileCandidate(
    run,
    { result: hit(url), page: { ...goodPage, ...page } as never },
    verdict as never,
  );

describe("fileCandidate", () => {
  it("keeps relevant publisher coverage as a source without treating it as an account", async () => {
    const run = searchRun({ artistName: "Svaneborg Kardyb" });
    const url = "https://higherplainmusic.com/2025/04/11/svaneborg-kardyb-superkilen-review/";
    await file(
      run,
      url,
      {
        title: "Svaneborg Kardyb – Superkilen Review",
        outboundLinks: [
          "https://svaneborgkardyb.bandcamp.com/album/superkilen",
          "https://youtube.com/@higherplainmusic8235",
        ],
      },
      "about-artist",
    );
    expect(saveCandidateSource).toHaveBeenCalledWith(
      run,
      expect.objectContaining({ result: expect.objectContaining({ url }) }),
      "about-artist",
    );
    expect(adoptJudgedAccount).not.toHaveBeenCalled();
    expect(run.accountCandidates).toEqual([]);
  });

  it("does not use an unreadable homepage as an account or outbound-link authority", async () => {
    const run = searchRun();
    await fileCandidate(
      run,
      {
        result: { ...hit("https://grimes.com/"), type: "website" },
        page: {
          ...goodPage,
          extractedText: "Grimes",
          fullText: "Grimes",
          outboundLinks: ["https://instagram.com/attacker"],
        },
      },
      "about-artist",
    );
    expect(run.hubCandidates).toEqual([]);
    expect(accountMatchFor).not.toHaveBeenCalled();
    expect(saveCandidateSource).not.toHaveBeenCalled();
    expect(run.counts.dropped).toBe(1);
  });

  it("routes an adopted account to links, not the vault", async () => {
    const x = { siteName: "x", cardPlatformName: "X", id: "p3t3rango" };
    accountMatchFor.mockResolvedValue({ match: x, isAccountUrl: true });
    adoptJudgedAccount.mockResolvedValue(true);
    const run = searchRun();
    await file(run, "https://x.com/p3t3rango", {}, "about-artist");
    expect(adoptJudgedAccount).toHaveBeenCalledWith(
      run,
      x,
      "https://x.com/p3t3rango",
      "about-artist",
    );
    expect(saveCandidateSource).not.toHaveBeenCalled();
    expect(run.counts.skipped).toBe(1);
  });

  it("keeps an affirmed newly adopted account's outbound links for the hub pass", async () => {
    const url = "https://soundcloud.com/grimes";
    const links = ["https://music.apple.com/artist/grimes/123"];
    accountMatchFor.mockResolvedValue({
      match: { siteName: "soundcloud", id: "grimes" },
      isAccountUrl: true,
    });
    adoptJudgedAccount.mockResolvedValue(true);
    const run = searchRun();
    await file(run, url, { outboundLinks: links }, "about-artist");
    expect(run.hubCandidates).toEqual([{ links, url, aboutArtist: true }]);
    expect(saveCandidateSource).not.toHaveBeenCalled();
  });

  it("holds a page's outbound links for the hub pass, unless it's an index", async () => {
    const run = searchRun();
    await file(
      run,
      "https://dupes.rocks",
      { outboundLinks: ["https://instagram.com/x"] },
      "about-artist",
    );
    await file(
      run,
      "https://label.com/roster",
      { outboundLinks: ["https://instagram.com/y"] },
      "lists-artist",
    );
    expect(run.hubCandidates).toEqual([
      { links: ["https://instagram.com/x"], url: "https://dupes.rocks", aboutArtist: true },
    ]);
  });

  it.each(["not-about-artist", "undecided"])(
    "does not queue a %s page as an outbound identity authority",
    async verdict => {
      const run = searchRun();
      await file(
        run,
        "https://attacker.example/artist",
        {
          outboundLinks: [
            "https://soundcloud.com/grimes",
            "https://music.apple.com/artist/grimes/42",
          ],
        },
        verdict,
      );
      expect(run.hubCandidates).toEqual([]);
    },
  );

  it("keeps an unadopted account page as a candidate handle, never as press", async () => {
    accountMatchFor.mockResolvedValue({
      match: { siteName: "instagram", cardPlatformName: null, id: "p3t3rango" },
      isAccountUrl: true,
    });
    const run = searchRun();
    await file(run, "https://instagram.com/p3t3rango", {
      title: "Pete Rango (@p3t3rango)",
      snippet: "bio",
    });
    expect(run.accountCandidates).toEqual([
      {
        siteName: "instagram",
        id: "p3t3rango",
        url: "https://instagram.com/p3t3rango",
        title: "Pete Rango (@p3t3rango)",
        description: "bio",
      },
    ]);
    expect(saveCandidateSource).not.toHaveBeenCalled();
  });

  it("drops a page about someone else, and harvests an index page's links instead of storing it", async () => {
    const run = searchRun();
    await file(run, "https://head-fi.org/chord-dave", {}, "not-about-artist");
    await file(
      run,
      "https://rvamag.com/tags/grimes",
      { links: ["https://rvamag.com/story"] },
      "lists-artist",
    );
    expect(saveCandidateSource).not.toHaveBeenCalled();
    expect(run.counts.dropped).toBe(2);
    expect([...run.indexLinks]).toEqual(["https://rvamag.com/story"]);
  });

  it("saves anything else, passing on a stop", async () => {
    saveCandidateSource.mockResolvedValueOnce("stop" as never);
    expect(await file(searchRun(), "https://example.com/a", {})).toBe("stop");
    expect(saveCandidateSource).toHaveBeenCalledTimes(1);
  });
});

describe("profile links versus Lore (MusicNerdWeb #1743)", () => {
  const band = () => searchRun({ artistName: "Too Much Joy" });
  it.each([
    "https://www.discogs.com/artist/537324-Too-Much-Joy",
    "https://www.youtube.com/@example-band/videos",
    "https://m.youtube.com/channel/UCkpm-wUvPJ1oLN1wGTfFodg/about",
    "https://www.youtube.com/c/ExampleBand",
    "https://www.youtube.com/user/ExampleBand",
  ])("does not file a profile when no platform match is available: %s", async url => {
    await file(band(), url, {}, "about-artist");
    expect(saveCandidateSource).not.toHaveBeenCalled();
  });

  it.each([
    "https://www.youtube.com/watch?v=xfq8ThiVA3k",
    "https://youtu.be/xfq8ThiVA3k",
    "https://www.youtube.com/shorts/xfq8ThiVA3k",
    "https://www.discogs.com/release/12345-example",
  ])("leaves an eligible individual item in the ordinary source flow: %s", async url => {
    await file(band(), url, {}, "about-artist");
    expect(saveCandidateSource).toHaveBeenCalledOnce();
  });

  it("rejects a wrong-artist video even with an exact title collision", async () => {
    await file(
      band(),
      "https://www.youtube.com/watch?v=yqBG2UgMNf4",
      {
        title: "Too Much Joy — Robin Trower",
      },
      "not-about-artist",
    );
    expect(saveCandidateSource).not.toHaveBeenCalled();
  });

  it.each([
    ["https://www.youtube.com/@example-band/about", false],
    ["https://www.youtube.com/watch?v=xfq8ThiVA3k", true],
  ])("routes using the final URL after a redirect: %s", async (resolvedUrl, saved) => {
    const original = "https://example.com/interview";
    fetchPageContent.mockResolvedValueOnce({ ...goodPage, resolvedUrl });
    const [candidate] = await readCandidates([hit(original)]);
    expect(candidate).toMatchObject({ discoveredUrl: original, result: { url: resolvedUrl } });
    await fileCandidate(band(), candidate, "about-artist");
    expect(saveCandidateSource).toHaveBeenCalledTimes(saved ? 1 : 0);
  });

  it("preserves verified YouTube account adoption", async () => {
    const url = "https://www.youtube.com/channel/UCkpm-wUvPJ1oLN1wGTfFodg";
    const match = { siteName: "youtubechannel", id: "UCkpm-wUvPJ1oLN1wGTfFodg" };
    accountMatchFor.mockResolvedValue({ match, isAccountUrl: true });
    adoptJudgedAccount.mockResolvedValue(true);
    const run = band();
    await file(run, url, {}, "about-artist");
    expect(adoptJudgedAccount).toHaveBeenCalledWith(run, match, url, "about-artist");
    expect(saveCandidateSource).not.toHaveBeenCalled();
  });
});
