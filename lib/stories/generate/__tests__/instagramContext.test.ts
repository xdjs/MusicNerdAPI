import { createHash } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import { artistPassages } from "../artistPassages";
import {
  INSTAGRAM_CAPTION_RULES,
  INSTAGRAM_CHECK_RULES,
  INSTAGRAM_SELECT_RULES,
  MIN_EXCERPT_CHARS,
} from "../const";
import { instagramContext } from "../instagramContext";
import { reviewArtistBatch } from "../reviewArtistBatch";
import { selectArtistLeads } from "../selectArtistLeads";
import { verifyStoryDrafts } from "../verifyStoryDrafts";
import { writeArtistPassage } from "../writeArtistPassage";

const call = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: call }));
const caption =
  "I wrote this song in my grandmother's kitchen in 2019 and recorded her old piano for the intro.";
const article = "Low recorded a radio session in the hallway next to a rehearsal room in Duluth.";
const note = "Caption posted from the artist's own Instagram account @low on 2024-05-01.";
const [post, web] = artistPassages("Low", [
  {
    url: "https://www.instagram.com/p/Code1/",
    title: "@low on Instagram",
    image: null,
    text: caption,
    instagram: {
      postId: "1",
      handle: "low",
      postedAt: "2024-05-01T23:30:00.000000Z",
      revision: createHash("sha256").update(caption).digest("hex"),
    },
  },
  { url: "https://example.org/feature", title: "Low", image: null, text: article },
]).map(p => ({ ...p, focus: "artist" as const }));
const draft = (citIndex: number) => ({
  kind: "artist" as const,
  headline: "Low wrote a song in a kitchen",
  text: "The intro uses an old piano.",
  citIndex,
  recommendedArtist: null,
});
const sent = () => call.mock.calls.at(-1)![0] as { instructions: string; prompt: string };
beforeEach(() => call.mockReset());

it("describes the account, handle and post date, and nothing for any other source", () => {
  expect(instagramContext(post)).toBe(note);
  expect(instagramContext(web)).toBeUndefined();
  expect(instagramContext({ ...web, origin: undefined })).toBeUndefined();
});

it("states what an account caption cannot prove", () => {
  expect(INSTAGRAM_CAPTION_RULES).toMatch(/first-person .*is the artist speaking.* by name/i);
  expect(INSTAGRAM_CAPTION_RULES).toMatch(
    /never mention Instagram, the caption, the post or the account/i,
  );
  expect(INSTAGRAM_CAPTION_RULES).toMatch(/tag,? .*mention.* (does not|never) prove.* credit/i);
  expect(INSTAGRAM_CAPTION_RULES).toMatch(/post date does not prove .*event/i);
  expect(INSTAGRAM_CAPTION_RULES).toMatch(/every claim .*must be backed by the passage itself/i);
});

it("settles identity for the checker and lets the proof cover the headline", () => {
  expect(INSTAGRAM_CHECK_RULES).toMatch(/I, we, my and our are the named artist/);
  expect(INSTAGRAM_CHECK_RULES).toMatch(/identity only when the caption says someone else/i);
  expect(INSTAGRAM_CHECK_RULES).toMatch(/body against the whole caption/i);
  expect(INSTAGRAM_CHECK_RULES).toMatch(/excerpt has to back the headline only/i);
  expect(INSTAGRAM_CHECK_RULES).toMatch(/one name can be an event, a release and a song/i);
});

it("steers selection away from teasers and lists", () => {
  expect(INSTAGRAM_SELECT_RULES).toMatch(/teaser .*told elsewhere/i);
  expect(INSTAGRAM_SELECT_RULES).toMatch(/list of activities with no single moment/i);
});

it("gives selection the note beside the caption only", async () => {
  call.mockResolvedValue({ output: { artist: [], discovery: [] } });
  await selectArtistLeads("Low", [post, web]);
  const rows = JSON.parse(sent().prompt).passages;
  expect(rows.find((r: unknown[]) => r[0] === post.index)).toEqual([
    post.index,
    expect.any(Number),
    post.title,
    caption,
    note,
  ]);
  expect(rows.find((r: unknown[]) => r[0] === web.index)).toHaveLength(4);
  expect(sent().instructions).toContain(INSTAGRAM_CAPTION_RULES + INSTAGRAM_SELECT_RULES);
  await selectArtistLeads("Low", [web]);
  expect(sent().instructions).not.toContain("Instagram");
});

it("gives the writer the same note and rules", async () => {
  call.mockResolvedValue({ output: { headline: "", text: "", recommendedArtist: null } });
  await writeArtistPassage("Low", post);
  expect(JSON.parse(sent().prompt)).toEqual({
    artist: "Low",
    focus: "artist",
    passage: caption,
    sourceNote: note,
  });
  expect(sent().instructions).toContain(INSTAGRAM_CAPTION_RULES);
  expect(sent().instructions).not.toContain(INSTAGRAM_CHECK_RULES);
  expect(sent().instructions).not.toContain(INSTAGRAM_SELECT_RULES);
  await writeArtistPassage("Low", web);
  expect(JSON.parse(sent().prompt)).toEqual({ artist: "Low", focus: "artist", passage: article });
  expect(sent().instructions).not.toContain("Instagram");
});

it("keeps a caption story about a tagged collaborator as the artist's own story", async () => {
  const output = {
    headline: "Low co-produced Nia Sultana's In the Morning",
    text: "Low also shared recording duties on the track.",
    recommendedArtist: "Nia Sultana",
  };
  call.mockResolvedValue({ output });
  const tagged = { ...post, focus: "discovery" as const };
  expect(await writeArtistPassage("Low", tagged)).toMatchObject({
    kind: "artist",
    recommendedArtist: null,
    headline: output.headline,
  });
  // A caption that spells the name out still recommends, and an article never changes kind.
  const named = { ...tagged, text: caption + " Produced with Nia Sultana." };
  expect(await writeArtistPassage("Low", named)).toMatchObject({
    kind: "discovery",
    recommendedArtist: "Nia Sultana",
  });
  expect(await writeArtistPassage("Low", { ...web, focus: "discovery" as const })).toMatchObject({
    kind: "discovery",
    recommendedArtist: null,
  });
});

it("gives the checker the same note and rules, and keeps the verbatim excerpt floor", async () => {
  const drafts = [draft(post.index), draft(web.index)];
  call.mockImplementation(async ({ prompt }) => ({
    output: {
      checks: JSON.parse(prompt).map((d: { index: number; document: string }) => ({
        index: d.index,
        supported: true,
        excerpt: d.document,
      })),
    },
  }));
  expect(await verifyStoryDrafts(drafts, [post, web])).toHaveLength(2);
  const inputs = JSON.parse(sent().prompt);
  expect(inputs[0]).toMatchObject({ document: caption, sourceNote: note });
  expect(inputs[1]).not.toHaveProperty("sourceNote");
  expect(sent().instructions).toContain(INSTAGRAM_CAPTION_RULES + INSTAGRAM_CHECK_RULES);
  expect(sent().instructions).toContain("at least 40 characters");

  const reject = vi.fn();
  call.mockResolvedValue({
    output: {
      checks: [{ index: 0, supported: true, excerpt: caption.slice(0, MIN_EXCERPT_CHARS - 1) }],
    },
  });
  expect(await verifyStoryDrafts([drafts[0]], [post], reject)).toEqual([]);
  expect(reject).toHaveBeenCalledWith(drafts[0], "short_excerpt");
  call.mockResolvedValue({
    output: { checks: [{ index: 0, supported: true, excerpt: caption.replace("2019", "2020") }] },
  });
  expect(await verifyStoryDrafts([drafts[0]], [post], reject)).toEqual([]);
  expect(reject).toHaveBeenLastCalledWith(drafts[0], "non_verbatim_excerpt");

  await verifyStoryDrafts([drafts[1]], [web]);
  expect(sent().instructions).not.toContain("Instagram");
});

it("saves a caption draft that the grouped check rejected and a check alone supports", async () => {
  const denied = { index: 0, supported: false, excerpt: "" };
  call
    .mockResolvedValueOnce({ output: { checks: [denied, { ...denied, index: 1 }] } })
    .mockResolvedValueOnce({
      output: { checks: [{ ...denied, supported: true, excerpt: caption }] },
    });
  const reject = vi.fn();
  const kept = await verifyStoryDrafts([draft(post.index), draft(web.index)], [post, web], reject);
  expect(kept.map(k => k.page.index)).toEqual([post.index]);
  expect(call).toHaveBeenCalledTimes(2);
  expect(JSON.parse(sent().prompt)).toHaveLength(1);
  expect(reject).toHaveBeenCalledTimes(1);
});

it("gives the editor the same note and rules", async () => {
  call.mockResolvedValue({ output: { keep: [post.index, web.index] } });
  const items = [
    { draft: draft(post.index), page: post },
    { draft: { ...draft(web.index), headline: "Low in a hallway", text: "In Duluth." }, page: web },
  ];
  expect(await reviewArtistBatch("Low", items, [], vi.fn())).toHaveLength(2);
  const { candidates } = JSON.parse(sent().prompt);
  expect(candidates[0]).toMatchObject({ passage: caption, sourceNote: note });
  expect(candidates[1]).not.toHaveProperty("sourceNote");
  expect(sent().instructions).toContain(INSTAGRAM_CAPTION_RULES);
  await reviewArtistBatch("Low", [items[1], { ...items[0], page: web }], [], vi.fn());
  expect(sent().instructions).not.toContain("Instagram");
});
