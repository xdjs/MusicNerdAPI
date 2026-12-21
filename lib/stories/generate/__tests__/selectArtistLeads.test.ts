import { expect, it, vi } from "vitest";
import { artistPassages } from "../artistPassages";
import { selectArtistLeads } from "../selectArtistLeads";

const call = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: call }));
const pages = artistPassages(
  "Low",
  Array.from({ length: 6 }, (_, i) => ({
    title: "Low",
    url: "https://example.org/" + Math.floor(i / 2),
    image: null,
    text: "Low recorded a radio session in the hallway next to a rehearsal room. Room " + i,
  })),
);

it("selects only real IDs, prioritizes artists, rejects overlapping passages and binds the URL in code", async () => {
  call.mockResolvedValueOnce({ output: { artist: [999, 1, 1, 4, 2, 3], discovery: [1, 2, 3, 6] } });
  const result = await selectArtistLeads("Low", pages);
  expect(result.map(p => [p.index, p.focus])).toEqual([
    [1, "artist"],
    [2, "artist"],
    [3, "artist"],
  ]);
  expect(result[0]).toMatchObject(pages[0]);
  expect(call.mock.calls[0][0].prompt).not.toContain("https://");
});
it("sends no empty requests and allows silence", async () => {
  call.mockReset();
  expect(await selectArtistLeads("Low", [])).toEqual([]);
  expect(call).not.toHaveBeenCalled();
  call.mockResolvedValueOnce({ output: { artist: [], discovery: [] } });
  expect(await selectArtistLeads("Low", pages)).toEqual([]);
});

it("for a song, names the song and asks only for passages about it", async () => {
  call.mockReset();
  call.mockResolvedValueOnce({ output: { artist: [1], discovery: [] } });
  await selectArtistLeads("Low", pages, [], 1000, "Lullaby");
  const sent = call.mock.calls[0][0];
  expect(JSON.parse(sent.prompt).song).toBe("Lullaby");
  // The title is data in the prompt, never part of the instructions.
  expect(sent.instructions).toContain("only mentions the song's title");
  expect(sent.instructions).not.toContain("Lullaby");
  // An artist's run is unchanged.
  call.mockResolvedValueOnce({ output: { artist: [1], discovery: [] } });
  await selectArtistLeads("Low", pages);
  expect(call.mock.calls[1][0].instructions).not.toContain("one song");
  expect(JSON.parse(call.mock.calls[1][0].prompt)).not.toHaveProperty("song");
});
