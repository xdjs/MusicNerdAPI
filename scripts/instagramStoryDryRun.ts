import { pathToFileURL } from "node:url";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { artistInstagramSources } from "@/lib/stories/generate/artistInstagramSources";
import { artistPassages } from "@/lib/stories/generate/artistPassages";
import { artistStorySources } from "@/lib/stories/generate/artistStorySources";
import { publicStoryDocuments } from "@/lib/stories/generate/publicStoryDocuments";

const profile = z.object({ name: z.string().trim().min(1), instagram: z.string().nullable() });

/**
 * LOCAL REVIEW ONLY. Not imported by any route, job or worker.
 *
 * For each artist ID, reads what a stories job would read (saved public sources and the artist's
 * own eligible Instagram captions) and ranks passages exactly as the job does. It stops there:
 * no search, no model call, no write. Every statement is a SELECT.
 *
 *   SUPABASE_DB_CONNECTION=<read-only connection> pnpm dlx tsx scripts/instagramStoryDryRun.ts <artist-id> [<artist-id> ...]
 *
 * @param artistIds - Artist IDs of the database the connection points at. Never names.
 * @param top - How many ranked caption passages to list for each artist.
 * @returns One entry per ID, in order: counts and the top caption passages with their permalinks.
 */
export async function instagramStoryDryRun(artistIds: string[], top = 5) {
  const report = [];
  for (const artistId of artistIds) {
    if (!z.uuid().safeParse(artistId).success) {
      report.push({ artistId, error: "Not an artist ID" });
      continue;
    }
    const found = profile.safeParse(
      rowsOf(
        await db.execute(sql`select name,instagram from artists where id=${artistId}::uuid`),
      )[0],
    );
    if (!found.success) {
      report.push({ artistId, error: "No artist with this ID" });
      continue;
    }
    const captions = await artistInstagramSources(artistId);
    const saved = await artistStorySources(artistId);
    const passages = artistPassages(
      found.data.name,
      await publicStoryDocuments(artistId, [...saved, ...captions]),
    );
    const ranked = passages.filter(p => p.origin.instagram);
    report.push({
      artistId,
      name: found.data.name,
      handle: found.data.instagram,
      eligibleCaptions: captions.length,
      savedDocuments: saved.length,
      passages: passages.length,
      captionPassages: ranked.length,
      top: ranked.slice(0, top).map(p => ({
        rank: p.index,
        url: p.url,
        postedAt: p.origin.instagram?.postedAt.slice(0, 10),
        start: p.origin.start,
        end: p.origin.end,
        text: p.text,
      })),
    });
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ids = process.argv.slice(2);
  if (!ids.length || !process.env.SUPABASE_DB_CONNECTION) {
    console.error(
      "Usage: SUPABASE_DB_CONNECTION=<read-only connection> pnpm dlx tsx scripts/instagramStoryDryRun.ts <artist-id> [<artist-id> ...]",
    );
    process.exit(1);
  }
  instagramStoryDryRun(ids).then(
    report => {
      console.log(JSON.stringify(report, null, 2));
      process.exit(0);
    },
    error => {
      console.error(error instanceof Error ? error.message : "Dry run failed");
      process.exit(1);
    },
  );
}
