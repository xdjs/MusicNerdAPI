/**
 * A song's title without what a service appends to it: "(feat. X)", "- Single",
 * "[Remastered]". Song stories are saved and looked up under this, so every service's
 * spelling of one song finds the same stories.
 *
 * @param title - The title as a service gives it.
 * @returns The title up to its first decoration; the whole title when it has none.
 */
export function songTitleBase(title: string): string {
  return title.split(/\s+[([]|\s+-\s+/)[0].trim();
}
