import { createHash } from "node:crypto";
import { generateArticleVerdict } from "./generateArticleVerdict";
import { db } from "@/lib/db/db";
import { namesArtist } from "@/lib/stories/generate/namesArtist";
import { buildArtistAnchor } from "@/lib/vault/buildArtistAnchor";
import { judgeSourceRelevance } from "@/lib/relevance/judgeSourceRelevance";
import { articleAccess } from "./articleAccess";
import { archiveUrl } from "./archiveUrl";
import type { Article, Proof, Topic } from "./types";

/** Reuse a verified public source only for its actual text. A new web page requires
 * a distinguishing catalog or account match in the fetched copy, never just its title. */
export async function confirmArticle(
  artist: Record<string, unknown> & { id: string; name: string },
  url: string,
  requested: Topic[],
  page: Article,
): Promise<Proof | null> {
  if (!archiveUrl(page.finalUrl) || !namesArtist(page.body, artist.name)) return null;
  const current = await articleAccess(db, artist.id, url, page.finalUrl);
  if (!current) return null;
  const { id, hash, text } = current;
  if (
    id &&
    (!hash ||
      !text ||
      text.trim().length < 200 ||
      (!page.body.includes(text.trim()) &&
        createHash("sha256").update(text).digest("hex") !== page.legacyDigest))
  )
    return null;
  const approved = current.approved && id && hash;
  const anchor =
    !approved || requested.length ? await buildArtistAnchor(artist, artist.name, true) : null;
  if (!approved) {
    if (!anchor) return null;
    const verdicts = await judgeSourceRelevance(
      anchor,
      [{ url: page.finalUrl, title: page.title, text: page.body }],
      generateArticleVerdict,
    );
    if (verdicts.get(page.finalUrl) !== "about-artist") return null;
  }
  const subjects = requested.filter(({ kind, name }) => {
    const list = kind === "album" ? anchor?.releases : anchor?.topTracks;
    if (!list?.some(t => t.toLowerCase() === name.toLowerCase())) return false;
    // A provider release can be a single, so require the page itself to say album.
    return kind === "album"
      ? page.body.split(/[.!?\n]/u).some(line => /\balbum\b/i.test(line) && namesArtist(line, name))
      : namesArtist(page.body, name);
  });
  return id && hash
    ? { proof: "vault", vaultId: id, vaultHash: hash, subjects }
    : { proof: "catalog", vaultId: null, vaultHash: null, subjects };
}
