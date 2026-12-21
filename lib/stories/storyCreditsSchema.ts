import { z } from "zod";

/** The most other artists one request may name: a song's credit, never a catalog. */
export const STORY_CREDITS_MAX = 5;

/** The other artists credited on the song being played, by Music Nerd ID, in credit order. */
export const storyCreditsSchema = z.array(z.uuid()).max(STORY_CREDITS_MAX);
