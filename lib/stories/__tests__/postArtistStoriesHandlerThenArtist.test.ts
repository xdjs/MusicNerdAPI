import { describe, expect, it } from "vitest";
import { ARTIST, m, NONE, req } from "./postArtistStoriesMocks";

const { postArtistStoriesHandler } = await import("@/lib/stories/postArtistStoriesHandler");

const isrc = "NL8RL2622115";
const body = JSON.stringify({ track: "rush", about: "song", isrc, then: "artist" });
const post = () => postArtistStoriesHandler(req(body), ARTIST);

describe('postArtistStoriesHandler with then: "artist"', () => {
  it("researches the song first, exactly as without it", async () => {
    m.recording.mockResolvedValue("Rush");
    m.researched.mockResolvedValue(false);
    expect((await post()).status).toBe(202);
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, { track: "Rush", album: null }, [], true);
    expect(m.owed).not.toHaveBeenCalled();
  });

  it("goes on to the artist when the song has nothing more, while the artist has no stories", async () => {
    m.recordingCredits.mockResolvedValue([]);
    m.owed.mockResolvedValue(true);
    // Already researched, just finished, or not a song the API can confirm.
    const settled = [
      () => (m.recording.mockResolvedValue("Rush"), m.researched.mockResolvedValue(true)),
      () => (m.researched.mockResolvedValue(false), m.recent.mockResolvedValueOnce(true)),
      () => m.recording.mockResolvedValue(null),
    ];
    for (const arrange of settled) {
      arrange();
      expect((await post()).status).toBe(202);
      expect(m.queue).toHaveBeenLastCalledWith(ARTIST, NONE, [], false);
    }
    expect(m.queue).toHaveBeenCalledTimes(3);
  });

  it("carries the song's other artists to the artist's job", async () => {
    const other = "10000000-0000-4000-8000-000000000002";
    m.recording.mockResolvedValue("Rush");
    m.researched.mockResolvedValue(true);
    m.owed.mockResolvedValue(true);
    m.recordingCredits.mockResolvedValue([ARTIST, other]);
    await post();
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, NONE, [ARTIST, other], false);
  });

  it("starts nothing for an artist who has stories, or whose run just finished: the saved stories answer", async () => {
    m.recording.mockResolvedValue("Rush");
    m.researched.mockResolvedValue(true);
    m.owed.mockResolvedValue(false);
    expect((await post()).status).toBe(200);
    // An unconfirmed song is no error here: the caller asked for the artist as the fallback.
    m.recording.mockResolvedValue(null);
    expect((await post()).status).toBe(200);
    // The artist's own run finished in the last ten minutes.
    m.owed.mockResolvedValue(true);
    m.recent.mockResolvedValue(true);
    expect((await post()).status).toBe(200);
    expect(m.queue).not.toHaveBeenCalled();
  });
});
