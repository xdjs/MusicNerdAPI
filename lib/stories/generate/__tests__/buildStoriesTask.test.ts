import { describe, it, expect } from "vitest";
import { buildStoriesTask } from "@/lib/stories/generate/buildStoriesTask";

describe("buildStoriesTask", () => {
  it("asks for two artist and two discovery stories for the artist", () => {
    const task = buildStoriesTask("Bio Ritmo", undefined);
    expect(task).toContain('TASK: Write 2 "artist" stories and 2 "discovery" stories.');
    expect(task).not.toContain('"track"');
  });

  it("asks for TV's shape for a track: artist, track (or context), discovery", () => {
    const task = buildStoriesTask("Bio Ritmo", { track: "Bilongo", album: "Puerta del Sur" });
    expect(task).toContain(
      'TASK: Write 1 "artist" story about Bio Ritmo, 1 "track" story about the track "Bilongo" by Bio Ritmo, from the album "Puerta del Sur", and 1 "discovery" story.',
    );
    expect(task).toContain('write a second "artist" story instead');
    expect(task).toContain('"track" focus: The origin story of this track');
  });

  it("asks for an album story for an album", () => {
    const task = buildStoriesTask("Bio Ritmo", { track: null, album: "Puerta del Sur" });
    expect(task).toContain('1 "album" story about the album "Puerta del Sur" by Bio Ritmo');
  });
});
