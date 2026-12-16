import { z } from "zod";

/** The stories tools' optional `track` and `album` (xdjs/MusicNerdWeb#1724). */
export const storyTargetInput = {
  track: z
    .string()
    .max(200)
    .optional()
    .describe("A track title: stories about that track instead of the artist"),
  album: z
    .string()
    .max(200)
    .optional()
    .describe("An album title: stories about that album, or the album the track is on"),
};
