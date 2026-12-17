import { expect, it, vi } from "vitest";
import { artist, model, job } from "./storyWorkerFixture";
import { readArtistStories } from "@/lib/stories/readArtistStories";
vi.mock("@/lib/stories/generate/gatherStoryResearch", () => ({
  gatherStoryResearch: async () => research,
}));
const proof = "An unreleased recording was tracked in a room next to a commercial bakery.";
const citations = [1, 2, 3, 4].map(index => ({
  index,
  url: "https://local.example/" + index,
  text: proof,
  title: "Private title",
  image: index === 2 ? "missing" : "https://image.example/1",
}));
const research = { artistName: artist.name, lore: "Secret text", citations };
const copy = { kind: "artist", headline: "Demo", text: "Sample", recommendedArtist: null };
it("persists only fixed reasons and draft references through retries and repeat generations", async () => {
  for (const repeat of [false, true]) {
    const { read, run } = await job();
    const stories = [99, 1, 1, 2, 3, 4].map(citIndex => ({ ...copy, citIndex }));
    const checks = [0, 1, 2, 3, 4].map(i => ({ index: i, supported: i !== 3, excerpt: proof }));
    model.mockResolvedValueOnce({ output: { stories } });
    await run();
    const item = (draftIndex: number, reason: string) => ({
      draftIndex,
      kind: "artist",
      citIndex: stories[draftIndex].citIndex,
      reason,
    });
    const rejections = [item(0, "missing_citation")];
    expect((await read()).state.storyDiagnostics).toEqual({ rejections, omitted: 0 });
    model.mockRejectedValueOnce(new Error("Transient"));
    await expect(run()).rejects.toThrow("Transient");
    model.mockResolvedValueOnce({ output: { checks } });
    await run();
    rejections.push(
      item(4, "unsupported"),
      item(2, "duplicate_source"),
      item(5, "not_selected"),
      item(3, "missing_image"),
    );
    if (repeat) rejections.push(item(1, "already_saved"));
    const completed = await read();
    expect(completed.status).toBe("done");
    expect(completed.state.storyDiagnostics).toEqual({ rejections, omitted: 0 });
    const result = await readArtistStories(artist.id, { track: null, album: null });
    expect(result.stories).toHaveLength(1);
    expect(JSON.stringify(result)).not.toMatch(/storyDiagnostics|unsupported|Secret text/);
  }
});

it.each(["unsupported", "missing_image"])("saves even if all drafts fail from %s", async reason => {
  const { read, run } = await job();
  const stories = [{ ...copy, citIndex: 2 }];
  const checks = [{ index: 0, supported: reason === "missing_image", excerpt: proof }];
  model.mockResolvedValueOnce({ output: { stories } });
  model.mockResolvedValueOnce({ output: { checks } });
  await run();
  await run();
  const rejections = [{ draftIndex: 0, kind: "artist", citIndex: 2, reason }];
  expect((await read()).state.storyDiagnostics).toEqual({ rejections, omitted: 0 });
});

it("keeps a checker category and location for a rejected claim, never its words", async () => {
  const { read, run } = await job();
  const stories = [
    { ...copy, citIndex: 1 },
    { ...copy, citIndex: 3 },
  ];
  model.mockResolvedValueOnce({ output: { stories } });
  const issue = { field: "headline", category: "causation" };
  const checks = [
    { index: 0, supported: false, excerpt: "", issue: { ...issue, quote: "private" } },
    { index: 1, supported: false, excerpt: "", issue: { field: "text", category: "private" } },
  ];
  model.mockResolvedValueOnce({ output: { checks } });
  const calls = model.mock.calls.length;
  await run();
  await run();
  expect(model.mock.calls.length - calls).toBe(2);
  expect((await read()).state.storyDiagnostics).toEqual({
    omitted: 0,
    rejections: [
      { draftIndex: 0, kind: "artist", citIndex: 1, reason: "unsupported", issue },
      { draftIndex: 1, kind: "artist", citIndex: 3, reason: "unsupported" },
    ],
  });
});
