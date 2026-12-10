import { z } from "zod";

const title = z
  .string()
  .max(200)
  .optional()
  .transform(t => t?.trim() || null);

/** The optional `track` and `album` of a stories read or generate request; blank means not sent. */
export const storyTargetSchema = z.object({ track: title, album: title }).strict();
