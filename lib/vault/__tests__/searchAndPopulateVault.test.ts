/**
 * The whole source search, end to end, against mocked leaves: search, page
 * fetch, judge, urlmap, MusicBrainz, link writes, source writes. Ported case
 * for case from MusicNerdWeb's `vaultWebSearch.test.ts` at 1e26d80f, minus the
 * cases for options this API doesn't take (`onSaved`, `provisionalSiteNames`,
 * `actorKind`).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import "@/lib/vault/searchAndPopulateVault";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const m = vi.hoisted(() => ({
  webSearch: vi.fn<(...args: any[]) => any>(),
  getArtist: vi.fn<(...args: any[]) => any>(),
  getAllLinks: vi.fn<(...args: any[]) => any>(),
  preview: vi.fn<(...args: any[]) => any>(),
  insert: vi.fn<(...args: any[]) => any>(),
  getSources: vi.fn<(...args: any[]) => any>(),
  fetchPage: vi.fn<(...args: any[]) => any>(),
  judge: vi.fn<(...args: any[]) => any>(),
  extract: vi.fn<(...args: any[]) => any>(),
  musicBrainz: vi.fn<(...args: any[]) => any>(),
  setLink: vi.fn<(...args: any[]) => any>(),
  record: vi.fn<(...args: any[]) => any>(async () => "activity-1"),
  dbExecute: vi.fn<(...args: any[]) => any>(async () => []),
}));
const mockWebSearch = m.webSearch,
  mockGetArtist = m.getArtist,
  mockGetAllLinks = m.getAllLinks,
  mockPreview = m.preview,
  mockInsert = m.insert,
  mockGetSources = m.getSources,
  mockFetchPage = m.fetchPage,
  mockJudge = m.judge,
  mockExtract = m.extract,
  mockMusicBrainz = m.musicBrainz,
  mockSetLink = m.setLink,
  dbExecute = m.dbExecute;
vi.mock("@/lib/db/db", () => ({ db: { execute: m.dbExecute } }));
vi.mock("@/lib/activity/recordArtistActivity", () => ({ recordArtistActivity: m.record }));
vi.mock("@/lib/ownership/findApprovedClaim", () => ({
  findApprovedClaim: async () => ({ id: "claim" }),
}));
vi.mock("@/lib/search/webSearch", () => ({ webSearch: m.webSearch }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.getArtist }));
vi.mock("@/lib/artists/getAllLinks", () => ({ getAllLinks: m.getAllLinks }));
vi.mock("@/lib/pages/fetchLinkPreview", () => ({ fetchLinkPreview: m.preview }));
vi.mock("@/lib/vault/insertVaultSource", () => ({ insertVaultSource: m.insert }));
vi.mock("@/lib/vault/getVaultSourcesByStatus", () => ({ getVaultSourcesByStatus: m.getSources }));
vi.mock("@/lib/pages/fetchPageContent", () => ({ fetchPageContent: m.fetchPage }));
vi.mock("@/lib/relevance/judgeSourceRelevance", () => ({ judgeSourceRelevance: m.judge }));
vi.mock("@/lib/artists/extractArtistId", () => ({ extractArtistId: m.extract }));
vi.mock("@/lib/musicbrainz/fetchMusicBrainzLinks", () => ({
  fetchMusicBrainzLinks: m.musicBrainz,
}));
vi.mock("@/lib/artistLinks/setArtistLink", () => ({ setArtistLink: m.setLink }));
vi.mock("@/lib/spotify/getSpotifyHeaders", () => ({
  getSpotifyHeaders: async () => ({ headers: { Authorization: "t" } }),
}));
vi.mock("@/lib/spotify/getSpotifyCatalogNames", () => ({
  getSpotifyCatalogNames: async () => ({ releases: [], topTracks: [] }),
}));
// Real behaviour, not a stub: the account check depends on it deciding
// whether a page title actually names this artist.
vi.mock("@/lib/artists/titleMatchesArtist", () => ({
  titleMatchesArtist: (title: string, name: string) => {
    const norm = (v: unknown) =>
      String(v ?? "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
    const t = norm(title),
      a = norm(name);
    return !!t && !!a && (t.includes(a) || a.includes(t));
  },
}));

// A page that verifies: 200, plenty of body text, and it names the artist.
const GOOD_BODY = "Grimes gave a long interview about her new record. ".repeat(20);
const goodPage = {
  title: "A",
  snippet: "s",
  extractedText: GOOD_BODY,
  fullText: GOOD_BODY,
  ogImage: null,
  status: 200,
};

type Cand = { url: string };

const hit = (url: string, title = "A Grimes Interview") => ({ url, title, snippet: "s" });

describe("searchAndPopulateVault", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockWebSearch.mockReset();
    mockWebSearch.mockResolvedValue([]);
    mockMusicBrainz.mockReset();
    mockMusicBrainz.mockResolvedValue(null);
    mockGetArtist.mockReset();
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Grimes",
      spotify: "sp1",
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
    });
    mockGetAllLinks.mockReset();
    mockGetAllLinks.mockResolvedValue([
      { siteName: "soundcloud", appStringFormat: "https://soundcloud.com/%@" },
      { siteName: "twitch", appStringFormat: "https://twitch.tv/%@" },
      { siteName: "youtube", appStringFormat: "https://youtube.com/@%@" },
    ]);
    mockInsert.mockReset();
    mockInsert.mockResolvedValue({
      id: "src-1",
      url: "https://example.com/a",
      title: "A",
      status: "pending",
    });
    mockFetchPage.mockReset();
    mockFetchPage.mockResolvedValue(goodPage);
    mockGetSources.mockReset();
    mockGetSources.mockResolvedValue([]);
    mockExtract.mockReset();
    mockExtract.mockResolvedValue(undefined);
    mockPreview.mockReset();
    mockPreview.mockResolvedValue({ title: null, imageUrl: null });
    mockSetLink.mockReset();
    mockSetLink.mockResolvedValue({});
    mockJudge.mockReset();
    mockJudge.mockImplementation(
      async (_anchor, candidates) => new Map(candidates.map((c: Cand) => [c.url, "undecided"])),
    );
    dbExecute.mockReset();
    dbExecute.mockResolvedValue([]);
    m.record.mockClear();
  });

  // ---- Retrieval ---------------------------------------------------------
  it("does not stop on a MusicBrainz Topic channel and only queries again after failed account verification", async () => {
    const topic = "https://youtube.com/channel/UCtopic";
    const reviewer = "https://youtube.com/@reviewer";
    const official = "https://youtube.com/@grimes";
    mockMusicBrainz.mockResolvedValue({ matchedBy: "identifier", urls: [topic], homepage: null });
    mockPreview.mockImplementation(async url => ({
      title: url === topic ? "Grimes - Topic - YouTube" : "",
      imageUrl: null,
    }));
    mockExtract.mockImplementation(async url =>
      url === topic
        ? { siteName: "youtubechannel", id: "UCtopic" }
        : url === reviewer || url === official
          ? { siteName: "youtube", id: new URL(url).pathname.slice(2) }
          : undefined,
    );
    mockWebSearch.mockImplementation(async (query, options) => {
      if (query === "Grimes official YouTube channel" && options.maxResults === 10)
        return [hit(topic), hit(reviewer)];
      if (query === '"Grimes" YouTube') return [hit(official)];
      return [];
    });
    mockFetchPage.mockImplementation(async url => ({
      ...goodPage,
      title:
        url === topic
          ? "Grimes - Topic - YouTube"
          : url === official
            ? "Grimes - YouTube"
            : "Review channel - YouTube",
      snippet: "",
      extractedText: null,
      fullText: null,
    }));
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1", { requireComplete: true });
    expect(mockSetLink).toHaveBeenCalledWith("a1", "youtube", "grimes");
    expect(mockSetLink.mock.calls.some(([, , id]) => id === "UCtopic" || id === "reviewer")).toBe(
      false,
    );
    const targeted = mockWebSearch.mock.calls.filter(([query]) => query.includes("YouTube"));
    expect(targeted.map(([query]) => query)).toEqual([
      "Grimes official YouTube channel",
      '"Grimes" YouTube',
    ]);
    const firstVerifyRead = mockFetchPage.mock.calls.findIndex(([url]) => url === reviewer);
    const secondQuery = mockWebSearch.mock.calls.findIndex(
      ([query]) => query === '"Grimes" YouTube',
    );
    expect(mockFetchPage.mock.invocationCallOrder[firstVerifyRead]).toBeLessThan(
      mockWebSearch.mock.invocationCallOrder[secondQuery],
    );
  });

  it("retrieves a missing official YouTube channel and rejects a reviewer's account through normal verification", async () => {
    const channel = "https://www.youtube.com/channel/UCh7KEjrvinFL2zZc_lz4LwQ";
    const reviewer = "https://www.youtube.com/@higherplainmusic8235";
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Svaneborg Kardyb",
      bandcamp: "svaneborgkardyb",
    });
    mockWebSearch.mockImplementation(async (_query, options) =>
      options?.includeDomains
        ? [hit(reviewer, "Higher Plain Music"), hit(channel, "Svaneborg Kardyb")]
        : [],
    );
    mockFetchPage.mockImplementation(async url => ({
      ...goodPage,
      title: url === channel ? "Svaneborg Kardyb - YouTube" : "Higher Plain Music - YouTube",
      snippet:
        url === channel ? "Official Artist Channel" : "Album reviews, including Svaneborg Kardyb",
      extractedText: null,
      fullText: null,
    }));
    mockExtract.mockImplementation(async url =>
      url === channel
        ? {
            siteName: "youtubechannel",
            cardPlatformName: "YouTube",
            id: "UCh7KEjrvinFL2zZc_lz4LwQ",
          }
        : url === reviewer
          ? { siteName: "youtube", cardPlatformName: "YouTube", id: "higherplainmusic8235" }
          : undefined,
    );
    mockJudge.mockResolvedValue(
      new Map([
        [channel, "undecided"],
        [reviewer, "not-about-artist"],
      ]),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1", { requireComplete: true });
    expect(mockFetchPage).toHaveBeenCalledWith(channel, expect.any(Object));
    expect(mockFetchPage).toHaveBeenCalledWith(reviewer, expect.any(Object));
    expect(mockSetLink).toHaveBeenCalledWith("a1", "youtubechannel", "UCh7KEjrvinFL2zZc_lz4LwQ");
    expect(mockSetLink.mock.calls.some(([, , id]) => id === "higherplainmusic8235")).toBe(false);
  });

  it("propagates provider failures for durable searches, retaining best-effort interactive search", async () => {
    mockWebSearch.mockRejectedValue(new Error("provider unavailable"));
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await expect(searchAndPopulateVault("a1", { requireComplete: true })).rejects.toThrow(
      "provider unavailable",
    );
    expect(mockWebSearch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ throwOnError: true }),
    );
    await expect(searchAndPopulateVault("a1")).resolves.toEqual([]);
  });

  it("propagates a failed source write instead of completing partial queued work", async () => {
    mockWebSearch.mockResolvedValue([hit("https://example.com/a")]);
    mockInsert.mockRejectedValue(new Error("source database unavailable"));
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await expect(searchAndPopulateVault("a1", { requireComplete: true })).rejects.toThrow(
      "source database unavailable",
    );
  });

  it("does not report a successful search when the durable deadline is exhausted", async () => {
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await expect(
      searchAndPopulateVault("a1", { requireComplete: true, deadline: Date.now() - 1 }),
    ).rejects.toThrow("deadline");
    expect(mockWebSearch).not.toHaveBeenCalled();
  });

  it("allows a confirmed zero-result durable search to finish", async () => {
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await expect(searchAndPopulateVault("a1", { requireComplete: true })).resolves.toEqual([]);
  });

  it.each(["fetch", "judge", "insert"])(
    "stops durable index following when the deadline expires before %s",
    async phase => {
      const index = "https://example.com/tag/grimes";
      const article = "https://example.com/interview";
      let now = 1000;
      const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
      mockWebSearch.mockResolvedValue([hit(index)]);
      mockFetchPage.mockImplementation(async url => {
        if (url === index) return { ...goodPage, links: [article] };
        if (phase === "judge") now = 3000;
        return goodPage;
      });
      mockJudge.mockImplementation(async (_a, candidates) => {
        if (candidates.some((c: Cand) => c.url === index) && phase === "fetch") now = 3000;
        if (candidates.some((c: Cand) => c.url === article) && phase === "insert") now = 3000;
        return new Map(
          candidates.map((c: Cand) => [c.url, c.url === index ? "lists-artist" : "about-artist"]),
        );
      });
      try {
        const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
        await expect(
          searchAndPopulateVault("a1", { requireComplete: true, deadline: 2000 }),
        ).rejects.toThrow("deadline");
        expect(mockInsert).not.toHaveBeenCalled();
        if (phase === "fetch")
          expect(mockFetchPage).not.toHaveBeenCalledWith(article, expect.anything());
        if (phase === "judge")
          expect(mockJudge.mock.calls.flatMap(c => c[1].map((r: Cand) => r.url))).not.toContain(
            article,
          );
      } finally {
        clock.mockRestore();
      }
    },
  );

  // Retrieval must be a search API, never a model. The previous implementation
  // enabled googleSearch grounding and then asked Gemini to "return ONLY a JSON
  // array", so the model AUTHORED the URLs — nothing bound its output to what
  // search actually returned. A real artist's vault filled with a YouTube video
  // whose ID 404s and a channel page that never mentions him.

  it("asks in exact phrases AND the way a person would type it", async () => {
    mockWebSearch.mockResolvedValue([hit("https://example.com/a")]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    const queries = mockWebSearch.mock.calls
      .filter(([query]) => !query.includes("YouTube"))
      .map(c => c[0]);
    expect(queries).toHaveLength(5);
    // The fifth asks a credits database. None of the editorial queries would
    // ever return one, and for a producer or engineer that is where most of
    // their actual work is recorded.
    expect(queries).toContain('"Grimes" discogs credits');

    // Three quoted. Unquoted, a multi-word name matches each token
    // independently — which is exactly how "Black Dave" returns Dave the UK
    // rapper.
    // Four quoted now: three editorial angles plus the credits lookup.
    expect(queries.filter(q => q.includes('"Grimes"'))).toHaveLength(4);

    // And one bare. All three quoted queries demand the exact phrase AND an
    // editorial word, so they systematically miss the artist's OWN pages: Black
    // Dave MK2's instagram is titled "Black Dave! (@blackdave.xyz)" and never
    // contains "Black Dave MK2", and his website appears only for the bare name.
    expect(queries).toContain("Grimes");
  });

  it("dedupes the same URL returned by more than one query", async () => {
    mockWebSearch.mockResolvedValue([hit("https://example.com/a"), hit("https://example.com/a")]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    const result = await searchAndPopulateVault("a1");
    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(result).toHaveLength(1);
  });

  it("retains the initiating ownership through discovery and source insertion", async () => {
    mockWebSearch.mockResolvedValue([hit("https://example.com/a")]);
    const { artistOperations } = await import("@/lib/ownership/artistOperations");
    const getActiveArtistOperation = () => artistOperations.getStore();
    const observed: unknown[] = [];
    mockInsert.mockImplementation(async () => {
      await Promise.resolve();
      observed.push(getActiveArtistOperation());
      return { id: "src-1", url: "https://example.com/a", status: "pending" };
    });
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    const { withArtistOperation } = await import("@/lib/ownership/withArtistOperation");
    await withArtistOperation("a1", { userId: "owner", expectedClaimId: "original-claim" }, () =>
      searchAndPopulateVault("a1"),
    );
    expect(observed).toEqual([
      {
        artistId: "a1",
        userId: "owner",
        expectedClaimId: "original-claim",
        activityId: "activity-1",
        sourceOrigin: "research",
      },
    ]);
    expect(getActiveArtistOperation()).toBeUndefined();
  });

  it("returns [] when the search API finds nothing, without inserting", async () => {
    mockWebSearch.mockResolvedValue([]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    const result = await searchAndPopulateVault("a1");
    expect(mockInsert).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });

  it("never re-offers a source the artist has already rejected", async () => {
    // A rejection is the most reliable signal we have about who an artist is
    // NOT, and it used to be discarded — discovery deduped against pending and
    // approved only, so Black Dave could reject the Chord DAVE amplifier
    // reviews and get them straight back on the next run.
    mockGetSources.mockImplementation(async (_id, status) =>
      status === "rejected"
        ? [{ id: "old", url: "https://example.com/not-me", status: "rejected" }]
        : [],
    );
    mockWebSearch.mockResolvedValue([
      hit("https://example.com/not-me"),
      hit("https://example.com/new"),
    ]);

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    const inserted = mockInsert.mock.calls.map(c => c[0].url);
    expect(inserted).not.toContain("https://example.com/not-me");
    expect(inserted).toContain("https://example.com/new");
    // Rejected URLs are dropped BEFORE the verification pass, so a rejection
    // also saves the fetch it would otherwise have cost.
    expect(mockFetchPage).not.toHaveBeenCalledWith("https://example.com/not-me", expect.anything());
  });

  it("still re-discovers a URL that was deleted rather than rejected", async () => {
    // A deleted row is gone from the table entirely, so it appears in none of
    // the three status sets — deletion must stay a way to get a fresh look.
    mockGetSources.mockResolvedValue([]);
    mockWebSearch.mockResolvedValue([hit("https://example.com/deleted-before")]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert.mock.calls.map(c => c[0].url)).toContain(
      "https://example.com/deleted-before",
    );
  });

  it("skips a profile we already hold as a link, but keeps other content on the same host", async () => {
    // Discovery kept offering an artist their own Spotify and X pages as
    // "sources about you". They are identity we already have, not research.
    // Matched on the stored VALUE appearing in the URL, not the host — host
    // matching would have discarded the Shockoe Sessions interview, the best
    // source found for another artist, purely because he has a YouTube link.
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Pete Rango",
      spotify: "3DmaZbBPnKSGnxYRpHobss",
      instagram: null,
      x: null,
      youtube: "p3t3rango",
      soundcloud: null,
      bandcamp: null,
    });
    mockWebSearch.mockResolvedValue([
      hit("https://open.spotify.com/artist/3DmaZbBPnKSGnxYRpHobss", "Pete Rango - Spotify"),
      hit("https://www.youtube.com/watch?v=GvqK4m2i9Mc", "Live session"),
    ]);

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    const inserted = mockInsert.mock.calls.map(c => c[0].url);
    expect(inserted).not.toContain("https://open.spotify.com/artist/3DmaZbBPnKSGnxYRpHobss");
    expect(inserted).toContain("https://www.youtube.com/watch?v=GvqK4m2i9Mc");
  });

  it("never stores a feed, and does not even fetch it", async () => {
    // A real artist's vault held rvamag.com/tags/<tag> AND
    // rvamag.com/tags/<tag>/feed. They looked like duplicates because an RSS
    // channel carries the same <title> as its page, but the second was raw XML
    // — clicking it hands a fan an XML document.
    mockWebSearch.mockResolvedValue([
      hit(
        "https://rvamag.com/tags/pete-rango-kevin-carroll/feed",
        "Pete Rango Kevin Carroll Archives - RVA Mag",
      ),
      hit("https://example.com/press.rss", "Press"),
      hit("https://example.com/real-article", "A real article"),
    ]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    const stored = mockInsert.mock.calls.map(c => c[0].url);
    expect(stored).not.toContain("https://rvamag.com/tags/pete-rango-kevin-carroll/feed");
    expect(stored).not.toContain("https://example.com/press.rss");
    expect(stored).toContain("https://example.com/real-article");
    // Filtered before the fetch, so it costs nothing.
    expect(mockFetchPage).not.toHaveBeenCalledWith(
      "https://rvamag.com/tags/pete-rango-kevin-carroll/feed",
      expect.anything(),
    );
  });

  it("keeps a scrape farm out of the vault, and does not even fetch it", async () => {
    // Pete, on finding a Boomplay page filed as press about him: "I don't want
    // boom play anywhere... That seems like just an agregator of music or
    // something. Not a legit source."
    //
    // Both routes it took are closed here. The readable one — Pharaoh Sistare's
    // Viberate stats page — is genuinely about the artist, so the judge affirms
    // it; the unreadable one carried his full name in its search title, so it
    // passed as a lead. Neither survives a host check, and the check runs before
    // the fetch so the page is never read or judged at all.
    mockJudge.mockImplementationOnce(
      async (_a, cands) => new Map(cands.map((c: Cand) => [c.url, "about-artist"])),
    );
    mockWebSearch.mockResolvedValue([
      hit(
        "https://www.boomplay.com/artists/20993709",
        "Grimes Songs MP3 Download, New Songs & Albums | Boomplay",
      ),
      hit(
        "https://www.viberate.com/artist/grimes",
        "Grimes - Songs, Events and Music Stats | Viberate.com",
      ),
      hit("https://example.com/real-article", "A real interview"),
    ]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    const stored = mockInsert.mock.calls.map(c => c[0].url);
    expect(stored).not.toContain("https://www.boomplay.com/artists/20993709");
    expect(stored).not.toContain("https://www.viberate.com/artist/grimes");
    expect(stored).toContain("https://example.com/real-article");
    for (const [url] of mockFetchPage.mock.calls) {
      expect(url).not.toContain("boomplay.com");
      expect(url).not.toContain("viberate.com");
    }
  });

  it("excludes LinkedIn namesakes before fetching or judging while retaining real coverage", async () => {
    const excluded = [
      "https://www.linkedin.com/in/grimes",
      "https://uk.linkedin.com/company/grimes",
      "https://LINKEDIN.COM./feed/update/123",
      "https://lnkd.in/abc",
    ];
    mockWebSearch.mockResolvedValue([
      ...excluded.map(url => hit(url, "Grimes musician")),
      hit("https://example.com/interview"),
    ]);
    mockJudge.mockImplementation(
      async (_a, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert.mock.calls.map(c => c[0].url)).toEqual(["https://example.com/interview"]);
    for (const url of excluded)
      expect(mockFetchPage).not.toHaveBeenCalledWith(url, expect.anything());
    expect(mockJudge.mock.calls[0][1].map((c: Cand) => c.url)).toEqual([
      "https://example.com/interview",
    ]);
  });

  it.each([200, 403])("excludes ordinary redirects to LinkedIn even with HTTP %s", async status => {
    mockWebSearch.mockResolvedValue([hit("https://example.com/short")]);
    mockFetchPage.mockResolvedValue({
      ...goodPage,
      status,
      resolvedUrl: "https://www.linkedin.com/in/grimes",
    });
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).not.toHaveBeenCalled();
    expect(mockJudge.mock.calls.flatMap(c => c[1])).toEqual([]);
  });

  it("excludes LinkedIn destinations reached through grounding redirects", async () => {
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValue({ url: "https://www.linkedin.com/in/grimes", ok: true } as Response);
    mockWebSearch.mockResolvedValue([
      hit("https://vertexaisearch.cloud.google.com/grounding-api-redirect/test"),
    ]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).not.toHaveBeenCalled();
    expect(mockFetchPage).not.toHaveBeenCalled();
    fetchMock.mockRestore();
  });

  it("filters index-followed LinkedIn URLs before fetching and redirected ones before judging", async () => {
    const direct = "https://www.linkedin.com/in/grimes";
    const indirect = "https://example.com/redirect";
    const article = "https://example.com/interview";
    const index = "https://example.com/tag/grimes";
    mockWebSearch.mockResolvedValue([hit(index)]);
    mockFetchPage.mockImplementation(async url =>
      url === index
        ? { ...goodPage, links: [direct, indirect, article] }
        : url === indirect
          ? { ...goodPage, resolvedUrl: direct }
          : goodPage,
    );
    mockJudge.mockImplementation(
      async (_a, candidates) =>
        new Map(
          candidates.map((c: Cand) => [c.url, c.url === index ? "lists-artist" : "about-artist"]),
        ),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert.mock.calls.map(c => c[0].url)).toEqual([article]);
    expect(mockFetchPage).not.toHaveBeenCalledWith(direct, expect.anything());
    expect(mockJudge.mock.calls.flatMap(c => c[1].map((r: Cand) => r.url))).not.toContain(indirect);
  });

  it("tells the judge what tier each candidate's host is", async () => {
    // Ranking orders a list that already exists. The tier is a fact handed to
    // the model WHILE it decides, which is the thing the meeting asked for: a
    // list the judge consults, not an ordering applied afterwards.
    mockWebSearch.mockResolvedValue([hit("https://example.com/a", "An interview")]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    const candidates = mockJudge.mock.calls[0][1];
    expect(candidates[0]).toHaveProperty("ownDomain");
  });

  it("recognises a profile stored as a whole url, not just as a handle", async () => {
    // Ten rows hold a url instead of a handle — a Facebook profile saved as
    // ".../people/Angela-Bofill/100044180243805/", a Bandcamp, a Discogs, six
    // Farcasters. Comparing the whole stored string against the search result
    // can essentially never match, so those artists' own profiles were not
    // recognised as theirs and could be filed as press ABOUT them.
    mockGetArtist.mockResolvedValueOnce({
      id: "a1",
      name: "Grimes",
      spotify: "sp1",
      facebookId: "https://www.facebook.com/people/Grimes/100044180243805/",
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
    });
    mockWebSearch.mockResolvedValue([
      hit("https://www.facebook.com/profile.php?id=100044180243805", "Grimes on Facebook"),
      hit("https://example.com/real-article", "A real interview"),
    ]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    const stored = mockInsert.mock.calls.map(c => c[0].url);
    expect(stored).not.toContain("https://www.facebook.com/profile.php?id=100044180243805");
    expect(stored).toContain("https://example.com/real-article");
  });

  it("drops an XML document served from an ordinary-looking URL", async () => {
    mockWebSearch.mockResolvedValue([hit("https://example.com/press", "Press")]);
    mockFetchPage.mockResolvedValue({
      title: "Press",
      snippet: "s",
      status: 200,
      extractedText: '<?xml version="1.0"?><rss><channel><title>Press</title></channel></rss>',
      fullText: '<?xml version="1.0"?><rss><channel><title>Press</title></channel></rss>',
      ogImage: null,
    });
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).not.toHaveBeenCalled();
  });

  // ---- Verification gate -------------------------------------------------
  // A search API cannot invent a URL, but a search hit is a claim about a page,
  // not the page: it can be dead, paywalled, repurposed, or about a namesake.
  // Nothing becomes a source until we have fetched it ourselves.

  it("verifies a candidate BEFORE storing it, and keeps the page's own content", async () => {
    mockJudge.mockResolvedValue(new Map([["https://example.com/a", "about-artist"]]));
    mockWebSearch.mockResolvedValue([hit("https://example.com/a")]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    expect(mockFetchPage).toHaveBeenCalledWith(
      "https://example.com/a",
      expect.objectContaining({ timeoutMs: expect.any(Number) }),
    );
    const row = mockInsert.mock.calls[0][0];
    expect(row.extractedText).toBe(GOOD_BODY); // the verification record
    expect(row.title).toBe("A"); // the PAGE's title, not the search hit's
  });

  it("drops a candidate whose URL does not exist (404)", async () => {
    mockWebSearch.mockResolvedValue([hit("https://example.com/gone")]);
    mockFetchPage.mockResolvedValue({
      title: null,
      snippet: null,
      extractedText: null,
      fullText: null,
      ogImage: null,
      status: 404,
    });
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    const result = await searchAndPopulateVault("a1");
    expect(mockInsert).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });

  it("keeps a bot-blocked page as an UNCITABLE lead rather than deleting a real source", async () => {
    mockWebSearch.mockResolvedValue([hit("https://example.com/blocked")]);
    mockFetchPage.mockResolvedValue({
      title: null,
      snippet: null,
      extractedText: null,
      fullText: null,
      ogImage: null,
      status: 403,
    });
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    const row = mockInsert.mock.calls[0][0];
    expect(row.extractedText).toBeNull(); // stored, but never citable
  });

  // ---- Relevance judgement ------------------------------------------------

  it("drops a page the judge says is about someone else, rather than keeping it as a lead", async () => {
    // We READ it and it isn't them. Leads exist for pages we could not read,
    // not for pages we read and rejected — a Chord DAVE amplifier review has no
    // business sitting in an artist's vault waiting to be dismissed by hand.
    mockJudge.mockImplementation(
      async () => new Map([["https://head-fi.org/chord-dave", "not-about-artist"]]),
    );
    mockWebSearch.mockResolvedValue([hit("https://head-fi.org/chord-dave", "Chord DAVE review")]);
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    const result = await searchAndPopulateVault("a1");
    expect(mockInsert).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });

  it("lets an affirmed page be citable even when it never spells the full name", async () => {
    // Black Dave's press is written under "Black Dave", which can never satisfy
    // requireFullName against "Black Dave MK2". The judge is stronger evidence
    // than a string match, so it lifts that constraint.
    const PRESS =
      "Dave has been putting out anime-inflected rap out of Charleston for years. ".repeat(20);
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Black Dave MK2",
      spotify: "sp1",
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
    });
    mockJudge.mockImplementation(
      async () => new Map([["https://example.com/press", "about-artist"]]),
    );
    mockWebSearch.mockResolvedValue([hit("https://example.com/press", "An interview")]);
    mockFetchPage.mockResolvedValue({
      title: "T",
      snippet: "s",
      extractedText: PRESS,
      fullText: PRESS,
      ogImage: null,
      status: 200,
    });

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert.mock.calls[0][0].extractedText).toBe(PRESS);
  });

  it("falls back to the name check when the judge abstains", async () => {
    // An unavailable judge must not delete real press.
    const RAPPER = "Dave talks about his song Black and growing up in south London. ".repeat(20);
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Black Dave",
      spotify: "sp1",
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
    });
    mockJudge.mockImplementation(
      async (_a, c) => new Map(c.map((x: Cand) => [x.url, "undecided"])),
    );
    mockWebSearch.mockResolvedValue([hit("https://theguardian.com/dave", "Dave")]);
    mockFetchPage.mockResolvedValue({
      title: "Dave",
      snippet: "s",
      extractedText: RAPPER,
      fullText: RAPPER,
      ogImage: null,
      status: 200,
    });

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    // Stored, but demoted — exactly the pre-judge behaviour.
    expect(mockInsert.mock.calls[0][0].extractedText).toBeNull();
  });

  it("never writes a link from a URL pattern alone, before the page is judged", async () => {
    // This shipped: en.wikipedia.org/wiki/Rango:_Music_from_the_Motion_Picture
    // was saved as a real artist's Wikipedia link, because the URL matched the
    // wikipedia pattern. Matching a platform's URL shape says nothing about
    // whose page it is.
    mockExtract.mockResolvedValue({
      siteName: "wikipedia",
      id: "Rango:_Music_from_the_Motion_Picture",
    });
    mockJudge.mockImplementation(
      async () =>
        new Map([
          [
            "https://en.wikipedia.org/wiki/Rango:_Music_from_the_Motion_Picture",
            "not-about-artist",
          ],
        ]),
    );
    mockWebSearch.mockResolvedValue([
      hit("https://en.wikipedia.org/wiki/Rango:_Music_from_the_Motion_Picture", "Rango soundtrack"),
    ]);

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockSetLink).not.toHaveBeenCalled();
  });

  it("does not infer an encyclopedia entry is the artist's account, even when affirmed", async () => {
    // A wikipedia or imdb identifier is an article title ABOUT a subject. An
    // article being about someone does not make it their account.
    mockExtract.mockResolvedValue({ siteName: "wikipedia", id: "Pete_Rango" });
    mockJudge.mockImplementation(
      async () => new Map([["https://en.wikipedia.org/wiki/Pete_Rango", "about-artist"]]),
    );
    mockWebSearch.mockResolvedValue([
      hit("https://en.wikipedia.org/wiki/Pete_Rango", "Pete Rango"),
    ]);

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockSetLink).not.toHaveBeenCalled();
  });

  it("routes an AFFIRMED social account to links instead of filing it as press", async () => {
    // The bug this exists for: a real artist finished onboarding with
    // x.com/<handle> in his vault as a "source" and no X link on his profile.
    mockExtract.mockResolvedValue({ siteName: "x", id: "p3t3rango" });
    mockJudge.mockImplementation(
      async () => new Map([["https://x.com/p3t3rango", "about-artist"]]),
    );
    mockWebSearch.mockResolvedValue([hit("https://x.com/p3t3rango", "Pete Rango")]);

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockSetLink).toHaveBeenCalledWith("a1", "x", "p3t3rango");
    expect(mockInsert).not.toHaveBeenCalled(); // and not stored as a source
  });

  it("will not adopt an instagram handle their own posts contradict", async () => {
    // An Instagram display name is free text, so an account can call itself
    // anything. A blank-slate run adopted instagram=pherosistar because the
    // page title read "Pharaoh Sistare (@pherosistar)" — the verification
    // asking "does this page name the artist" was satisfied by an account
    // merely CLAIMING to be him. His real handle is pharaohsistare, which we
    // already know because we scraped his feed and every post carries it.
    //
    // Requiring the handle to resemble the name would also catch this, and
    // would also reject p3t3rango for Pete Rango, which is his real account.
    dbExecute.mockImplementation(async (q: SQL) =>
      renderSql(q).text.includes("artist_social_posts")
        ? [{ owner_username: "pharaohsistare" }]
        : [],
    );

    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Pharaoh Sistare",
      spotify: null,
      deezer: null,
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
      facebook: null,
      twitch: null,
    });
    mockExtract.mockResolvedValue({ siteName: "instagram", id: "pherosistar" });
    mockJudge.mockImplementation(
      async () => new Map([["https://www.instagram.com/pherosistar/", "about-artist"]]),
    );
    mockWebSearch.mockResolvedValue([
      hit(
        "https://www.instagram.com/pherosistar/",
        "Pharaoh Sistare (@pherosistar) • Instagram photos and videos",
      ),
    ]);

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    expect(mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`)).not.toContain(
      "instagram=pherosistar",
    );
  });

  it("has no opinion about a handle when nothing has been scraped", async () => {
    // The guard above must stay silent for an artist we have never scraped,
    // or a genuinely cold start adopts nothing at all.
    dbExecute.mockImplementation(async () => []);

    mockExtract.mockResolvedValue({ siteName: "x", id: "p3t3rango" });
    mockJudge.mockImplementation(
      async () => new Map([["https://x.com/p3t3rango", "about-artist"]]),
    );
    mockWebSearch.mockResolvedValue([hit("https://x.com/p3t3rango", "Pete Rango")]);

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    expect(mockSetLink).toHaveBeenCalledWith("a1", "x", "p3t3rango");
  });

  it("will not treat a lookalike domain as the artist's own site", async () => {
    // Flagged by a security review. The check was a substring test on a
    // hostname, so anyone could register <artistname>-fans.example, publish
    // their own handles on it, and have the relevance judge affirm the page —
    // a fan site genuinely IS about the artist. Those handles then became the
    // artist's public profile links.
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Pete Rango",
      spotify: null,
      deezer: null,
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
      facebook: null,
      twitch: null,
    });
    mockWebSearch.mockResolvedValue([hit("https://peterango-fans.example/links", "Pete Rango")]);
    mockFetchPage.mockResolvedValue({
      ...goodPage,
      url: "https://peterango-fans.example/links",
      aboutArtist: true,
      outboundLinks: ["https://www.instagram.com/not_his_account/"],
    });
    mockExtract.mockImplementation(async u =>
      String(u).includes("instagram") ? { siteName: "instagram", id: "not_his_account" } : null,
    );

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    expect(mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`)).not.toContain(
      "instagram=not_his_account",
    );
  });

  it("will not treat an artist-named subdomain of someone else's domain as theirs", async () => {
    // Second security finding, on the fix for the first. Matching the leftmost
    // label was still bypassable: anyone who controls attacker.example can
    // serve an artist-themed page at peterango.attacker.example. Ownership
    // lives at the REGISTRABLE domain.
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Pete Rango",
      spotify: null,
      deezer: null,
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
      facebook: null,
      twitch: null,
    });
    mockWebSearch.mockResolvedValue([hit("https://peterango.attacker.example/", "Pete Rango")]);
    mockFetchPage.mockResolvedValue({
      ...goodPage,
      url: "https://peterango.attacker.example/",
      aboutArtist: true,
      outboundLinks: ["https://www.instagram.com/not_his_account/"],
    });
    mockExtract.mockImplementation(async u =>
      String(u).includes("instagram") ? { siteName: "instagram", id: "not_his_account" } : null,
    );

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    expect(mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`)).not.toContain(
      "instagram=not_his_account",
    );
  });

  it("drops an unreadable page whose title is about a different musician", async () => {
    // Real regression, seen by the product owner on his own profile:
    // blogcritics.org answers our fetch with 403, so the body is unreadable and
    // the page classifies as a "lead" — a real URL, filed as a non-citable
    // source. The only evidence we ever had was the search title, "Music
    // Review: Pete Seeger - Pete Seeger At 89", which is about somebody else.
    // We filed it against Pete Rango and made him look at it.
    mockWebSearch.mockResolvedValue([
      hit(
        "https://blogcritics.org/music-review-pete-seeger-pete-seeger",
        "Music Review: Pete Seeger - Pete Seeger At 89 | Blogcritics",
      ),
    ]);
    mockFetchPage.mockResolvedValue({
      title: "Source from blogcritics.org",
      snippet: "",
      extractedText: "",
      fullText: "",
      ogImage: null,
      status: 403,
      url: "https://blogcritics.org/music-review-pete-seeger-pete-seeger",
    });
    mockExtract.mockResolvedValue(null);

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("still keeps an unreadable page whose title IS about the artist", async () => {
    // The rule must not throw away a real interview behind a paywall. (This
    // block's artist is Grimes; an earlier version of this test named a
    // different artist in the title and was correctly rejected, which is the
    // guard working rather than failing.)
    mockWebSearch.mockResolvedValue([
      hit("https://example.com/interview", "An interview with Grimes on making records"),
    ]);
    mockFetchPage.mockResolvedValue({
      title: "Source from example.com",
      snippet: "",
      extractedText: "",
      fullText: "",
      ogImage: null,
      status: 403,
      url: "https://example.com/interview",
    });
    mockExtract.mockResolvedValue(null);

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    expect(mockInsert).toHaveBeenCalled();
  });

  // ---- Namesakes ---------------------------------------------------------

  it("does not let a namesake article become citable (the Black Dave case)", async () => {
    // Real, working, readable page — about Dave the UK rapper and his song
    // "Black". `nameAppearsIn`'s distinctive-token fallback reduces "Black Dave"
    // to "black", which this page contains, so without requireFullName it would
    // classify as `verified`, gain extractedText, and be cited in the artist's
    // About. A plausible wrong-artist source is worse than an obvious fake.
    const RAPPER = "Dave talks about his song Black and growing up in south London. ".repeat(20);
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Black Dave",
      spotify: "sp1",
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
    });
    mockWebSearch.mockResolvedValue([
      hit("https://theguardian.com/dave", "Dave: 'Black is confusing'"),
    ]);
    mockFetchPage.mockResolvedValue({
      title: "Dave",
      snippet: "s",
      extractedText: RAPPER,
      fullText: RAPPER,
      ogImage: null,
      status: 200,
    });

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    const row = mockInsert.mock.calls[0][0];
    expect(row.extractedText).toBeNull(); // demoted to an unverified lead
  });

  it("does not verify a name-shaped domain without identity evidence", async () => {
    // A matching hostname alone does not distinguish namesakes.
    const SITE = "RANGO. Producer, artist, and builder. Selected work below. ".repeat(20);
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Pete Rango",
      spotify: "sp1",
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
    });
    mockWebSearch.mockResolvedValue([hit("https://peterango.com", "Pete Rango")]);
    mockFetchPage.mockResolvedValue({
      title: "Pete Rango",
      snippet: "s",
      extractedText: SITE,
      fullText: SITE,
      ogImage: null,
      status: 200,
    });

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert.mock.calls[0][0].extractedText).toBeNull();
    expect(mockInsert.mock.calls[0][0].identityAssessed).toBe(false);
  });

  it("keeps third-party pages without identity evidence unverified", async () => {
    // The namesake gate must still hold everywhere else.
    const RAPPER = "Dave talks about his song Black and growing up in south London. ".repeat(20);
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Black Dave",
      spotify: "sp1",
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
    });
    mockWebSearch.mockResolvedValue([hit("https://theguardian.com/dave", "Dave")]);
    mockFetchPage.mockResolvedValue({
      title: "Dave",
      snippet: "s",
      extractedText: RAPPER,
      fullText: RAPPER,
      ogImage: null,
      status: 200,
    });

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert.mock.calls[0][0].extractedText).toBeNull();
  });

  it("does not verify a page from the full name alone", async () => {
    const REAL = "Black Dave released a new project this week in Charleston. ".repeat(20);
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Black Dave",
      spotify: "sp1",
      instagram: null,
      x: null,
      youtube: null,
      soundcloud: null,
      bandcamp: null,
    });
    mockWebSearch.mockResolvedValue([hit("https://example.com/real", "Black Dave interview")]);
    mockFetchPage.mockResolvedValue({
      title: "T",
      snippet: "s",
      extractedText: REAL,
      fullText: REAL,
      ogImage: null,
      status: 200,
    });

    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");

    const row = mockInsert.mock.calls[0][0];
    expect(row.extractedText).toBeNull();
    expect(row.identityAssessed).toBe(false);
  });

  describe("adopting handles from the artist's own page", () => {
    beforeEach(() => {
      // Outbound adoption now requires an affirmative relevance verdict.
      mockJudge.mockImplementation(
        async (_anchor, candidates) =>
          new Map(candidates.map((candidate: Cand) => [candidate.url, "about-artist"])),
      );
    });
    it("retains Higher Plain Music coverage without adopting its publisher's YouTube", async () => {
      const review = "https://higherplainmusic.com/2025/04/11/svaneborg-kardyb-superkilen-review/";
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Svaneborg Kardyb",
        bandcamp: "svaneborgkardyb",
        youtube: null,
      });
      mockGetAllLinks.mockResolvedValue([]);
      mockWebSearch.mockResolvedValue([hit(review, "Svaneborg Kardyb – Superkilen Review")]);
      mockFetchPage.mockResolvedValue({
        ...goodPage,
        title: "Svaneborg Kardyb – Superkilen Review",
        extractedText: "A review of Svaneborg Kardyb's Superkilen album. ".repeat(20),
        fullText: "A review of Svaneborg Kardyb's Superkilen album. ".repeat(20),
        outboundLinks: [
          "https://svaneborgkardyb.bandcamp.com/album/superkilen",
          "https://www.youtube.com/@higherplainmusic8235",
        ],
      });
      mockExtract.mockImplementation(async url =>
        String(url).includes("youtube.com/@higherplainmusic8235")
          ? { siteName: "youtube", cardPlatformName: "YouTube", id: "higherplainmusic8235" }
          : undefined,
      );
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");
      expect(mockSetLink).not.toHaveBeenCalled();
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({ url: review, status: "pending" }),
      );
    });
    // The existing own-domain heuristic recognizes this synthetic fixture's
    // full artist-name domain. An alias domain with only outbound known-account
    // links is insufficient authority; see the negative cases below.
    const OWN_SITE = "https://sherwinndupesbrice.com";
    const OUTBOUND = [
      "https://dupes.bandcamp.com/album/convergence",
      "https://www.instagram.com/dupesdidit",
      "https://www.facebook.com/dupesdidit/",
    ];
    const resolve = async (url: string) => {
      if (url.includes("bandcamp"))
        return { siteName: "bandcamp", cardPlatformName: "Bandcamp", id: "dupes" };
      if (url.includes("instagram"))
        return { siteName: "instagram", cardPlatformName: "Instagram", id: "dupesdidit" };
      if (url.includes("facebook"))
        return { siteName: "facebook", cardPlatformName: "Facebook", id: "dupesdidit" };
      return undefined;
    };

    it("adopts them from an affirmed domain accepted by the existing own-domain check", async () => {
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        bandcamp: "dupes",
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
      });
      mockWebSearch.mockResolvedValue([hit(OWN_SITE, "Dupes")]);
      mockFetchPage.mockResolvedValue({ ...goodPage, outboundLinks: OUTBOUND });
      mockExtract.mockImplementation(resolve);
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      const adopted = mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`);
      expect(adopted).toContain("instagram=dupesdidit");
      expect(adopted).toContain("facebook=dupesdidit");
      // Already held — re-writing it is pointless churn.
      expect(adopted).not.toContain("bandcamp=dupes");
    });

    it("never writes the same platform twice in one pass — the first answer stands", async () => {
      // Sherwinn Brice ended a run with bandcamp=radicalone, another artist's
      // Bandcamp, taken from an album page that credits him. The
      // judge-affirmed path wrote bandcamp three times (dupes, dupes,
      // radicalone) and the last won: its "already have it" gate reads a
      // record fetched BEFORE the loop, which cannot see what the loop just
      // wrote. The gate was there and was reading a stale answer.
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        bandcamp: null,
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
      });
      mockWebSearch.mockResolvedValue([
        hit("https://dupes.bandcamp.com", "Dupes"),
        hit("https://radicalone.bandcamp.com/album/whine-up", "Radical One"),
      ]);
      mockJudge.mockImplementation(
        async (_a, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
      );
      mockFetchPage.mockResolvedValue({ ...goodPage, outboundLinks: [] });
      mockExtract.mockImplementation(async url =>
        url.includes("radicalone")
          ? { siteName: "bandcamp", cardPlatformName: "Bandcamp", id: "radicalone" }
          : url.includes("bandcamp")
            ? { siteName: "bandcamp", cardPlatformName: "Bandcamp", id: "dupes" }
            : undefined,
      );
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      const bandcampWrites = mockSetLink.mock.calls.filter(c => c[1] === "bandcamp");
      expect(bandcampWrites).toHaveLength(1);
      expect(bandcampWrites[0][2]).toBe("dupes");
    });

    it("leaves every held column alone when the caller names none — the default is unchanged", async () => {
      // Without this, "treat a full column as open" could quietly become the
      // default for every other caller of this function.
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        bandcamp: "dupes",
        instagram: "dupes",
        facebook: "dupes",
        x: null,
        youtube: null,
        soundcloud: null,
      });
      mockWebSearch.mockResolvedValue([hit(OWN_SITE, "Dupes")]);
      mockFetchPage.mockResolvedValue({ ...goodPage, outboundLinks: OUTBOUND });
      mockExtract.mockImplementation(resolve);
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      const adopted = mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`);
      expect(adopted).not.toContain("instagram=dupesdidit");
      expect(adopted).not.toContain("facebook=dupesdidit");
    });

    it("adopts NOTHING from a page that proves no connection to the artist", async () => {
      // The dangerous case: a magazine's footer links to the MAGAZINE's
      // Instagram. Without corroboration we would put a publication's social
      // account on an artist's profile.
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        bandcamp: "dupes",
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
      });
      mockWebSearch.mockResolvedValue([hit("https://somemagazine.com/review", "Review")]);
      mockFetchPage.mockResolvedValue({
        ...goodPage,
        outboundLinks: [
          "https://www.instagram.com/somemagazine",
          "https://www.facebook.com/somemagazine",
        ],
      });
      mockExtract.mockImplementation(async url =>
        url.includes("instagram")
          ? { siteName: "instagram", cardPlatformName: "Instagram", id: "somemagazine" }
          : url.includes("facebook")
            ? { siteName: "facebook", cardPlatformName: "Facebook", id: "somemagazine" }
            : undefined,
      );
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      expect(mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`)).not.toContain(
        "instagram=somemagazine",
      );
    });

    it("does not let an outbound @-prefixed saved account authorize an unverified alias domain", async () => {
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        bandcamp: "@dupes",
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
      });
      mockWebSearch.mockResolvedValue([hit("https://www.dupes.rocks", "Dupes")]);
      mockFetchPage.mockResolvedValue({ ...goodPage, outboundLinks: OUTBOUND });
      mockExtract.mockImplementation(resolve);
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      expect(mockSetLink).not.toHaveBeenCalled();
      expect(mockInsert).toHaveBeenCalled();
    });

    it("adopts NEITHER when the page names two handles for one platform", async () => {
      // An artist's footer can carry their own Instagram beside their label's.
      // The pre-loop artist snapshot never sees what the loop just wrote, so
      // without a guard the second silently overwrites the first and link order
      // decides which handle an artist ends up with.
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        bandcamp: "dupes",
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
      });
      mockWebSearch.mockResolvedValue([hit(OWN_SITE, "Dupes")]);
      mockFetchPage.mockResolvedValue({
        ...goodPage,
        outboundLinks: [
          "https://dupes.bandcamp.com/album/convergence",
          "https://www.instagram.com/dupesdidit",
          "https://www.instagram.com/hislabelrecords",
        ],
      });
      mockExtract.mockImplementation(async url =>
        url.includes("bandcamp")
          ? { siteName: "bandcamp", cardPlatformName: "Bandcamp", id: "dupes" }
          : url.includes("dupesdidit")
            ? { siteName: "instagram", cardPlatformName: "Instagram", id: "dupesdidit" }
            : url.includes("hislabelrecords")
              ? { siteName: "instagram", cardPlatformName: "Instagram", id: "hislabelrecords" }
              : undefined,
      );
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      const adopted = mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`);
      expect(adopted).not.toContain("instagram=dupesdidit");
      expect(adopted).not.toContain("instagram=hislabelrecords");
    });

    it("adopts a newly affirmed account page's own links after that account is saved mid-run", async () => {
      // The post-loop hub pass sees the Bandcamp identity saved while filing
      // that same account page. It does not grant authority to another site
      // merely because that site links Bandcamp.
      const live: Record<string, unknown> = {
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        deezer: "dz1",
        bandcamp: null,
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
      };
      mockGetArtist.mockImplementation(async () => ({ ...live }));
      // Writes land on the record the way they do in production, so the
      // post-loop re-read can see them.
      mockSetLink.mockImplementation(async (_id, site, value) => {
        live[site] = value;
        return {};
      });

      mockWebSearch.mockResolvedValue([hit("https://dupes.bandcamp.com/", "Sherwinn Dupes Brice")]);
      mockFetchPage.mockResolvedValue({
        ...goodPage,
        outboundLinks: OUTBOUND,
      });
      // The bandcamp page is judged as the artist's, which is what routes it
      // into links mid-loop and makes it available as a corroborator after.
      mockJudge.mockImplementation(
        async (_a, candidates) =>
          new Map(
            candidates.map((c: Cand) => [
              c.url,
              c.url.includes("bandcamp") || c.url === OWN_SITE ? "about-artist" : "undecided",
            ]),
          ),
      );
      mockExtract.mockImplementation(resolve);

      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      expect(live.bandcamp).toBe("dupes"); // picked up mid-run
      expect(live.instagram).toBe("dupesdidit"); // adopted after, via that
    });

    it("propagates a verified handle to a platform we had nothing for", async () => {
      // Profile discovery, given only the NAME "Sherwinn Dupes Brice", produced
      // `dupes` — wrong — and missed his SoundCloud. Given `dupesdidit`, read
      // off his own site, a probe finds it at once.
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        bandcamp: "dupes",
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
        twitch: null,
      });
      mockWebSearch.mockResolvedValue([hit(OWN_SITE, "Dupes")]);
      mockFetchPage.mockResolvedValue({ ...goodPage, outboundLinks: OUTBOUND });
      mockExtract.mockImplementation(resolve);
      // Only soundcloud answers for him.
      mockPreview.mockImplementation(async url =>
        String(url).includes("soundcloud.com/dupesdidit")
          ? { title: "Sherwinn Dupes Brice", imageUrl: "https://cdn/x.jpg" }
          : { title: null, imageUrl: null },
      );

      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      expect(mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`)).toContain("soundcloud=dupesdidit");
    });

    it("never overwrites a platform the artist already has", async () => {
      // Restored after a code review noticed it had been dropped in the
      // rewrite. setArtistLink is an unconditional upsert, so nothing below it
      // protects a link the artist already had — the guard is the
      // `if (artist[platform]) continue` at the top of the propagation loop,
      // and it needs pinning against the three adoption paths that now exist.
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        bandcamp: "dupes",
        soundcloud: "his-real-soundcloud", // already known, must survive
        instagram: null,
        x: null,
        youtube: null,
        facebook: null,
        twitch: null,
      });
      mockWebSearch.mockResolvedValue([hit(OWN_SITE, "Dupes")]);
      mockFetchPage.mockResolvedValue({ ...goodPage, outboundLinks: OUTBOUND });
      mockExtract.mockImplementation(resolve);
      // Everything answers, so only the already-have guard can stop the write.
      mockPreview.mockImplementation(async () => ({
        title: "Sherwinn Dupes Brice",
        imageUrl: null,
      }));

      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      const written = mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`);
      expect(written.filter(w => w.startsWith("soundcloud="))).toEqual([]);
    });

    it("abstains when the scan runs out of time before checking every handle", async () => {
      // A deadline check inside the handle loop used to `break` and leave
      // resolved.length === 1, which is indistinguishable from "exactly one
      // answered" — so a partial scan was adopted as a confirmed match. A scan
      // that did not finish cannot conclude anything.
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Pete Rango",
        spotify: "sp1",
        bandcamp: "peterango",
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
        twitch: null,
      });
      mockWebSearch.mockResolvedValue([hit(OWN_SITE, "Pete Rango")]);
      mockFetchPage.mockResolvedValue({ ...goodPage, outboundLinks: OUTBOUND });
      mockExtract.mockImplementation(resolve);

      // Every probe burns real time, so the budget is gone partway through.
      const realNow = Date.now;
      let clock = realNow();
      vi.spyOn(Date, "now").mockImplementation(() => clock);
      mockPreview.mockImplementation(async url => {
        clock += 6000; // six seconds a probe, against a 10s propagation budget
        return String(url).includes("p3t3rango")
          ? { title: "Pete Rango", imageUrl: null }
          : { title: null, imageUrl: null };
      });

      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");
      vi.restoreAllMocks();

      // Whatever it managed to probe, a cut-short platform scan writes nothing.
      const written = mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`);
      expect(written.filter(w => w.startsWith("twitch="))).toEqual([]);
    });

    it("abstains when two verified handles both answer on one platform", async () => {
      // Pete Rango is p3t3rango on Instagram and X, peterango on SoundCloud.
      // twitch.tv answers for BOTH, with titles that only echo the handle back,
      // so there is nothing to choose between them. Taking whichever came first
      // gave him twitch=peterango when his Twitch is p3t3rango — a wrong link,
      // which is worse than the gap it replaced.
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Pete Rango",
        spotify: "sp1",
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
        twitch: null,
      });
      mockWebSearch.mockResolvedValue([
        hit("https://www.instagram.com/p3t3rango", "Pete Rango"),
        hit("https://soundcloud.com/peterango", "Pete Rango"),
      ]);
      // Identity is taken from the page we already fetched — title AND
      // description — rather than from a second request for the title alone.
      mockFetchPage.mockImplementation(async url => ({
        ...goodPage,
        outboundLinks: [],
        title: String(url).includes("instagram")
          ? "Pete Rango (@p3t3rango) • Instagram photos and videos"
          : "Pete Rango",
        snippet: "Pete Rango on the internet",
      }));
      mockExtract.mockImplementation(async url =>
        String(url).includes("instagram")
          ? { siteName: "instagram", cardPlatformName: "Instagram", id: "p3t3rango" }
          : String(url).includes("soundcloud")
            ? { siteName: "soundcloud", cardPlatformName: "SoundCloud", id: "peterango" }
            : undefined,
      );
      // Both account pages confirm, and twitch answers for BOTH handles.
      mockPreview.mockImplementation(async url => {
        const u = String(url);
        if (u.includes("instagram.com/p3t3rango"))
          return { title: "Pete Rango (@p3t3rango)", imageUrl: "i" };
        if (u.includes("soundcloud.com/peterango")) return { title: "Pete Rango", imageUrl: "i" };
        if (u.includes("twitch.tv/"))
          return { title: `${u.split("/").pop()} - Twitch`, imageUrl: "i" };
        return { title: null, imageUrl: null };
      });

      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      const written = mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`);
      expect(written).toContain("instagram=p3t3rango");
      expect(written).toContain("soundcloud=peterango");
      expect(written.some(w => w.startsWith("twitch="))).toBe(false);
    });

    it("will not adopt a platform route mistaken for a handle", async () => {
      // instagram.com/p/<id> resolves to the "handle" p — one adoption away
      // from writing that onto an artist row.
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Sherwinn Dupes Brice",
        spotify: "sp1",
        bandcamp: "dupes",
        instagram: null,
        x: null,
        youtube: null,
        soundcloud: null,
        facebook: null,
      });
      mockWebSearch.mockResolvedValue([hit(OWN_SITE, "Dupes")]);
      mockFetchPage.mockResolvedValue({
        ...goodPage,
        outboundLinks: [
          "https://dupes.bandcamp.com/album/convergence",
          "https://www.instagram.com/p/DN3G",
        ],
      });
      mockExtract.mockImplementation(async url =>
        url.includes("bandcamp")
          ? { siteName: "bandcamp", cardPlatformName: "Bandcamp", id: "dupes" }
          : url.includes("instagram")
            ? { siteName: "instagram", cardPlatformName: "Instagram", id: "p" }
            : undefined,
      );
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");

      expect(mockSetLink.mock.calls.map(c => `${c[1]}=${c[2]}`)).not.toContain("instagram=p");
    });
  });

  it("outside an operation, runs under the approved claim and records its own source_search", async () => {
    mockWebSearch.mockResolvedValue([hit("https://example.com/a")]);
    const { artistOperations } = await import("@/lib/ownership/artistOperations");
    const observed: unknown[] = [];
    mockInsert.mockImplementation(async () => {
      observed.push(artistOperations.getStore());
      return { id: "src-1", url: "https://example.com/a", status: "pending" };
    });
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(m.record).toHaveBeenCalledWith("a1", "source_search");
    expect(observed).toEqual([
      {
        artistId: "a1",
        expectedClaimId: "claim",
        activityId: "activity-1",
        sourceOrigin: "research",
      },
    ]);
  });

  it("inside a job's operation, keeps the job's activity and records nothing new", async () => {
    const { withArtistOperation } = await import("@/lib/ownership/withArtistOperation");
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await withArtistOperation("a1", { expectedClaimId: "c", activityId: "job-event" }, () =>
      searchAndPopulateVault("a1", { requireComplete: true }),
    );
    expect(m.record).not.toHaveBeenCalled();
  });
  it.each(["not-about-artist", "undecided"])(
    "does not trust an identifier-matched MusicBrainz homepage when relevance is %s",
    async verdict => {
      const homepage = "https://untrusted.example/";
      mockMusicBrainz.mockResolvedValue({ matchedBy: "identifier", urls: [], homepage });
      mockFetchPage.mockResolvedValue({
        ...goodPage,
        title: "Grimes",
        outboundLinks: ["https://instagram.com/attacker"],
      });
      mockJudge.mockImplementation(
        async (_anchor, candidates) => new Map(candidates.map((c: Cand) => [c.url, verdict])),
      );
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      expect(await searchAndPopulateVault("a1")).toEqual([]);
      expect(mockJudge).toHaveBeenCalledWith(
        expect.anything(),
        expect.arrayContaining([expect.objectContaining({ url: homepage })]),
      );
      expect(mockInsert).not.toHaveBeenCalled();
      expect(mockSetLink).not.toHaveBeenCalled();
    },
  );
  it("does not retain an unreadable MusicBrainz homepage even when the judge affirms it", async () => {
    mockMusicBrainz.mockResolvedValue({
      matchedBy: "identifier",
      urls: [],
      homepage: "https://grimes.com/",
    });
    mockFetchPage.mockResolvedValue({
      ...goodPage,
      title: "Grimes",
      extractedText: "Grimes",
      fullText: "Grimes",
    });
    mockJudge.mockImplementation(
      async (_anchor, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    expect(await searchAndPopulateVault("a1")).toEqual([]);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("keeps identifier-matched MusicBrainz catalog URLs and homepage even when search is empty", async () => {
    const apple = "https://music.apple.com/us/artist/grimes/123";
    const beatport = "https://www.beatport.com/artist/grimes/456";
    mockMusicBrainz.mockResolvedValue({
      matchedBy: "identifier",
      urls: [apple, beatport],
      homepage: "https://grimes.com/",
    });
    mockFetchPage.mockResolvedValue({ ...goodPage, title: "Grimes" });
    mockJudge.mockImplementation(
      async (_anchor, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
    );
    mockInsert.mockImplementation(async data => ({ id: data.url, ...data }));
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    const onSaved = vi.fn();
    const saved = await searchAndPopulateVault("a1", { onSaved });
    expect(saved.map(source => [source.url, source.type])).toEqual([
      [apple, "music"],
      [beatport, "music"],
      ["https://grimes.com/", "website"],
    ]);
    expect(onSaved).toHaveBeenCalledTimes(3);
    expect(mockJudge).toHaveBeenCalledWith(
      expect.anything(),
      expect.arrayContaining([expect.objectContaining({ url: "https://grimes.com/" })]),
    );
    expect(mockSetLink).not.toHaveBeenCalled();
  });

  it("continues MusicBrainz and web research after a mapped catalog write fails interactively", async () => {
    const apple = "https://music.apple.com/artist/123";
    const story = "https://example.com/grimes-interview";
    dbExecute.mockImplementation(async (query: SQL) =>
      renderSql(query).text.includes("from artist_id_mappings")
        ? [{ platform: "apple_music", platform_id: "123", confidence: "high", source: "manual" }]
        : [],
    );
    mockWebSearch.mockResolvedValue([hit(story)]);
    mockFetchPage.mockResolvedValue({ ...goodPage, title: "Grimes" });
    mockInsert.mockImplementation(async data => {
      if (data.url === apple) throw new Error("catalog write failed");
      return { id: data.url, ...data };
    });
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    const saved = await searchAndPopulateVault("a1");
    expect(mockMusicBrainz).toHaveBeenCalled();
    expect(mockWebSearch).toHaveBeenCalled();
    expect(saved.map(source => source.url)).toEqual([story]);
  });

  it.each([false, true])(
    "isolates optional mapping lookup failure only for non-durable research (requireComplete=%s)",
    async requireComplete => {
      const story = "https://example.com/grimes-interview";
      dbExecute.mockImplementation(async (query: SQL) => {
        if (renderSql(query).text.includes("from artist_id_mappings"))
          throw new Error("mapping lookup failed");
        return [];
      });
      mockWebSearch.mockResolvedValue([hit(story)]);
      mockInsert.mockImplementation(async data => ({ id: data.url, ...data }));
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      const research = searchAndPopulateVault("a1", { requireComplete });
      if (requireComplete) {
        await expect(research).rejects.toThrow("mapping lookup failed");
        expect(mockMusicBrainz).not.toHaveBeenCalled();
        expect(mockWebSearch).not.toHaveBeenCalled();
        expect(mockInsert).not.toHaveBeenCalled();
      } else {
        const saved = await research;
        expect(mockMusicBrainz).toHaveBeenCalled();
        expect(mockWebSearch).toHaveBeenCalled();
        expect(saved.map(source => source.url)).toEqual([story]);
      }
    },
  );

  it("discovers catalog links from a newly adopted hosted artist account", async () => {
    const profile = "https://soundcloud.com/grimes";
    const apple = "https://music.apple.com/artist/grimes/123";
    const live: Record<string, unknown> = { id: "a1", name: "Grimes", soundcloud: null };
    mockGetArtist.mockImplementation(async () => ({ ...live }));
    mockSetLink.mockImplementation(async (_id, site, value) => {
      live[site] = value;
      return {};
    });
    mockWebSearch.mockResolvedValue([hit(profile, "Grimes")]);
    mockFetchPage.mockImplementation(async url => ({
      ...goodPage,
      title: "Grimes",
      outboundLinks: url === profile ? [apple] : [],
    }));
    mockExtract.mockImplementation(async url =>
      url === profile ? { siteName: "soundcloud", id: "grimes" } : undefined,
    );
    mockJudge.mockImplementation(
      async (_anchor, candidates) =>
        new Map(candidates.map((candidate: Cand) => [candidate.url, "about-artist"])),
    );
    mockInsert.mockImplementation(async data => ({ id: data.url, ...data }));
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    const saved = await searchAndPopulateVault("a1");
    expect(live.soundcloud).toBe("grimes");
    expect(saved.map(source => [source.url, source.type])).toEqual([[apple, "music"]]);
  });

  it.each(["catalog fetch", "handle verification"])(
    "does not adopt MusicBrainz handles after the deadline expires during %s",
    async phase => {
      const apple = "https://music.apple.com/us/artist/grimes/123";
      const instagram = "https://instagram.com/grimes";
      let now = 1000;
      const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
      mockMusicBrainz.mockResolvedValue({
        matchedBy: "identifier",
        urls: [apple, instagram],
        homepage: null,
      });
      mockFetchPage.mockImplementation(async () => {
        if (phase === "catalog fetch") now = 3000;
        return { ...goodPage, title: "Grimes" };
      });
      mockExtract.mockImplementation(async url => {
        if (url !== instagram) return undefined;
        if (phase === "handle verification") now = 3000;
        return { siteName: "instagram", id: "grimes" };
      });
      try {
        const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
        await searchAndPopulateVault("a1", { deadline: 2000 });
        expect(mockSetLink).not.toHaveBeenCalled();
        expect(mockWebSearch).not.toHaveBeenCalled();
        if (phase === "catalog fetch") expect(mockInsert).not.toHaveBeenCalled();
      } finally {
        clock.mockRestore();
      }
    },
  );

  it("skips an existing homepage reached through a redirect but saves same-site coverage", async () => {
    const home = "https://grimes.com/";
    const alias = "http://www.grimes.com/?utm_source=search";
    const redirect = "https://example.com/grimes-home";
    const interview = "https://grimes.com/interviews/new-record";
    mockGetSources.mockImplementation(async (_id, status) =>
      status === "approved" ? [{ url: home, type: "website", status }] : [],
    );
    mockWebSearch.mockResolvedValue([hit(alias), hit(redirect), hit(interview)]);
    mockFetchPage.mockImplementation(async url => ({
      ...goodPage,
      resolvedUrl: url === redirect ? home : url,
    }));
    mockJudge.mockImplementation(
      async (_anchor, pages) => new Map(pages.map((page: Cand) => [page.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockFetchPage).not.toHaveBeenCalledWith(alias, expect.anything());
    expect(mockInsert.mock.calls.map(([row]) => [row.url, row.type])).toEqual([
      [interview, "interview"],
    ]);
  });

  it("keeps catalog profiles from a corroborated own page while preserving its editorial source", async () => {
    const home = "https://grimes.com/";
    const apple = "https://music.apple.com/us/artist/grimes/123";
    const knownSpotify = "https://open.spotify.com/artist/3DmaZbBPnKSGnxYRpHobss";
    mockGetArtist.mockResolvedValue({
      id: "a1",
      name: "Grimes",
      spotify: "3DmaZbBPnKSGnxYRpHobss",
    });
    mockWebSearch.mockResolvedValue([hit(home, "Grimes")]);
    mockFetchPage.mockImplementation(async url => ({
      ...goodPage,
      title: "Grimes",
      outboundLinks: url === home ? [knownSpotify, apple] : [],
    }));
    mockExtract.mockImplementation(async url =>
      url === knownSpotify ? { siteName: "spotify", id: "3DmaZbBPnKSGnxYRpHobss" } : undefined,
    );
    mockJudge.mockImplementation(
      async (_anchor, candidates) =>
        new Map(candidates.map((candidate: Cand) => [candidate.url, "about-artist"])),
    );
    mockInsert.mockImplementation(async data => ({ id: data.url, ...data }));
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({ url: home, type: "website" }),
    );
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({ url: apple, type: "music", status: "pending" }),
    );
  });

  it.each(["about-artist", "not-about-artist"])(
    "does not adopt catalog URLs from a third-party hub merely linking a known account (%s)",
    async verdict => {
      const page = "https://third-party.example/grimes";
      const apple = "https://music.apple.com/us/artist/grimes/123";
      const spotify = "https://open.spotify.com/artist/3DmaZbBPnKSGnxYRpHobss";
      mockGetArtist.mockResolvedValue({
        id: "a1",
        name: "Grimes",
        spotify: "3DmaZbBPnKSGnxYRpHobss",
      });
      mockWebSearch.mockResolvedValue([hit(page, "Grimes")]);
      mockFetchPage.mockResolvedValue({
        ...goodPage,
        title: "Grimes",
        outboundLinks: [spotify, apple],
      });
      mockExtract.mockImplementation(async url =>
        url === spotify ? { siteName: "spotify", id: "3DmaZbBPnKSGnxYRpHobss" } : undefined,
      );
      mockJudge.mockImplementation(
        async (_anchor, candidates) =>
          new Map(candidates.map((candidate: Cand) => [candidate.url, verdict])),
      );
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");
      expect(mockFetchPage.mock.calls.map(([url]) => url)).not.toContain(apple);
      expect(mockInsert.mock.calls.map(([row]) => row.url)).not.toContain(apple);
    },
  );

  it("routes judged catalog search hits to music and never turns a release URL into an artist ID", async () => {
    const artist = "https://www.beatport.com/artist/grimes/456";
    const release = "https://open.spotify.com/album/2up3OPMp9Tb4dAKM2erWXQ";
    mockWebSearch.mockResolvedValue([hit(artist), hit(release)]);
    mockExtract.mockImplementation(async url =>
      url === release ? { siteName: "spotify", id: "2up3OPMp9Tb4dAKM2erWXQ" } : undefined,
    );
    mockJudge.mockImplementation(
      async (_anchor, candidates) =>
        new Map(candidates.map((candidate: Cand) => [candidate.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert.mock.calls.map(([source]) => [source.url, source.type])).toEqual([
      [artist, "music"],
      [release, "music"],
    ]);
    expect(mockSetLink).not.toHaveBeenCalled();
  });
  it("uses a normal HTTP redirect's catalog identity during ordinary search", async () => {
    const original = "https://grimes.com/listen";
    const final = "https://music.apple.com/artist/grimes/123";
    mockWebSearch.mockResolvedValue([hit(original)]);
    mockFetchPage.mockResolvedValue({ ...goodPage, resolvedUrl: final });
    mockJudge.mockImplementation(
      async (_a, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ url: final, type: "music" }));
  });
  it("keeps a mixed-use recording Audio when a grounding redirect is resolved before fetching", async () => {
    const original = "https://vertexaisearch.cloud.google.com/grounding-api-redirect/token";
    const final = "https://soundcloud.com/show/interview";
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue({ url: final } as Response);
    try {
      mockWebSearch.mockResolvedValue([hit(original)]);
      mockFetchPage.mockResolvedValue({ ...goodPage, resolvedUrl: final });
      mockJudge.mockImplementation(
        async (_a, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
      );
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1");
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({ url: final, type: "audio" }),
      );
    } finally {
      fetch.mockRestore();
    }
  });
  it("retains a distinct Spotify ID after reading a case-only rejected catalog URL", async () => {
    const rejected = "https://open.spotify.com/artist/AAAAAAAAAAAAAAAAAAAAAA";
    const valid = "https://open.spotify.com/artist/aaaaaaaaaaaaaaaaaaaaaa";
    mockGetArtist.mockResolvedValue({ id: "a1", name: "Grimes" });
    mockWebSearch.mockResolvedValue([hit(valid)]);
    mockGetSources.mockImplementation(async (_a, status) =>
      status === "rejected" ? [{ url: rejected }] : [],
    );
    mockJudge.mockImplementation(
      async (_a, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ url: valid, type: "music" }));
  });
  it("preserves a final catalog URL's existing rejection after a normal redirect", async () => {
    const original = "https://grimes.com/listen";
    const final = "https://music.apple.com/artist/grimes/123";
    mockWebSearch.mockResolvedValue([hit(original)]);
    mockFetchPage.mockResolvedValue({ ...goodPage, resolvedUrl: final });
    mockGetSources.mockImplementation(async (_a, status) =>
      status === "rejected" ? [{ url: final }] : [],
    );
    mockJudge.mockImplementation(
      async (_a, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).not.toHaveBeenCalled();
  });
  it("does not grant hub ownership from an artist-looking URL that redirects elsewhere", async () => {
    const original = "https://grimes.com/listen";
    const final = "https://unrelated.example/profile";
    const apple = "https://music.apple.com/artist/grimes/123";
    mockWebSearch.mockResolvedValue([hit(original)]);
    mockFetchPage.mockImplementation(async url => ({
      ...goodPage,
      title: "Grimes",
      resolvedUrl: url === original ? final : url,
      outboundLinks: url === original ? [apple] : [],
    }));
    mockJudge.mockImplementation(
      async (_a, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockFetchPage.mock.calls.map(([url]) => url)).not.toContain(apple);
    expect(mockInsert.mock.calls.map(([source]) => source.url)).not.toContain(apple);
  });
  it.each([
    "https://soundcloud.com/interview-show/grimes-chat",
    "https://www.mixcloud.com/interview-show/grimes-chat/",
    "https://audius.co/interview_show/grimes-chat",
  ])("keeps a spoken item as audio through ordinary search: %s", async url => {
    mockWebSearch.mockResolvedValue([hit(url, "Grimes interview about her new record")]);
    mockJudge.mockImplementation(
      async (_anchor, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ url, type: "audio" }));
  });

  it("keeps an index-followed spoken item as audio", async () => {
    const index = "https://example.com/artists/grimes";
    const spoken = "https://www.mixcloud.com/show/grimes-discussion/";
    mockWebSearch.mockResolvedValue([hit(index)]);
    mockFetchPage.mockImplementation(async url => ({
      ...goodPage,
      links: url === index ? [spoken] : [],
    }));
    mockJudge.mockImplementation(
      async (_anchor, candidates) =>
        new Map(
          candidates.map((c: Cand) => [c.url, c.url === index ? "lists-artist" : "about-artist"]),
        ),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({ url: spoken, type: "audio" }),
    );
  });
  it("stops hub handle adoption when catalog fetching consumes the deadline", async () => {
    const home = "https://grimes.com/";
    const apple = "https://music.apple.com/artist/123";
    const instagram = "https://instagram.com/grimesmusic";
    let now = 1000;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    try {
      mockWebSearch.mockResolvedValue([hit(home, "Grimes")]);
      mockFetchPage.mockImplementation(async url => {
        if (url === apple) now = 3000;
        return {
          ...goodPage,
          title: "Grimes",
          outboundLinks: url === home ? [apple, instagram] : [],
        };
      });
      mockExtract.mockImplementation(async url =>
        url === instagram ? { siteName: "instagram", id: "grimesmusic" } : undefined,
      );
      mockJudge.mockImplementation(
        async (_anchor, candidates) =>
          new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
      );
      const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
      await searchAndPopulateVault("a1", { deadline: 2000 });
      expect(mockSetLink).not.toHaveBeenCalled();
      expect(mockInsert.mock.calls.map(([source]) => source.url)).toEqual([home]);
    } finally {
      clock.mockRestore();
    }
  });
  it.each([
    ["bandcamp", "https://grimes.bandcamp.com/album/new-release", "music"],
    ["soundcloud", "https://soundcloud.com/grimes/a-conversation", "audio"],
    ["audius", "https://audius.co/grimes/a-conversation", "audio"],
    ["mixcloud", "https://www.mixcloud.com/grimes/a-conversation/", "audio"],
    ["subvert", "https://subvert.fm/grimes/new-release", "music"],
  ])("retains discovered content on an already-known %s account", async (platform, url, type) => {
    mockGetArtist.mockResolvedValue({ id: "a1", name: "Grimes", [platform]: "grimes" });
    mockWebSearch.mockResolvedValue([hit(url)]);
    mockJudge.mockImplementation(
      async (_anchor, candidates) => new Map(candidates.map((c: Cand) => [c.url, "about-artist"])),
    );
    const { searchAndPopulateVault } = await import("@/lib/vault/searchAndPopulateVault");
    await searchAndPopulateVault("a1");
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({ url, type, status: "pending" }),
    );
    expect(mockSetLink).not.toHaveBeenCalled();
  });
});
