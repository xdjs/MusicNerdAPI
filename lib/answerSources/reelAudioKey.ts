/**
 * The question key for a reel's shared audio. Must match the keys MusicNerdWeb
 * stored byte for byte, which is why it isn't `shortCodeFromUrl`.
 *
 * @param url - The reel's url.
 * @returns The stored key.
 */
export function reelAudioKey(url: string): string {
  const code = url.match(/\/p\/([^/]+)\/?/)?.[1];
  const slug = url
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 60);
  return `social_audio_${code ?? (slug || "x")}`;
}
