import { reviewCreditContext } from "./reviewCreditContext";
import { reviewRecordingReferences } from "./reviewRecordingReferences";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { loadPlaybackSubject } from "../playback/loadPlaybackSubject";
import { loadStoryInventory } from "../facts/loadStoryInventory";
import { playbackSchema } from "../playback/schemas";
import { selectPlayback } from "../playback/selectPlayback";
import type { ResearchTarget, Preparation } from "./types";
import { targetRowsSchema } from "./schemas";
import { loadRecordingLeads } from "./loadRecordingLeads";
import { rankStoryEvidence } from "./rankStoryEvidence";

import { loadResearchDocuments } from "./loadResearchDocuments";
/** Internal, read-only review input. Never expose source text or trigger a job on a play. */
export async function preparePlaybackResearch(value: unknown): Promise<Preparation> {
  const request = playbackSchema.safeParse(value);
  if (!request.success) throw new Error("Invalid research scope");
  const input = request.data;
  return db.transaction(
    async (tx): Promise<Preparation> => {
      const subject = await loadPlaybackSubject(tx, input);
      if (subject.match === "conflict" || subject.match === "unresolved")
        return { state: "identity", reason: subject.match };
      const { artistIds, recordingId, releaseId } = subject;
      const { editions } = await loadStoryInventory(tx, subject);
      const { coverage } = selectPlayback(input, subject, editions);
      const missing = coverage.filter(c => c.state === "missing").map(c => c.kind);
      const blocked = coverage.filter(c => c.state === "unresolved").map(c => c.kind);
      if (
        input.fallback === "artist" &&
        coverage.some(c => ["album", "track"].includes(c.kind) && c.state !== "available") &&
        !missing.includes("artist") &&
        !editions.some(e => e.card.kind === "artist")
      )
        missing.push("artist");
      if (!missing.length)
        return blocked.length ? { state: "identity", reason: "unresolved" } : { state: "covered" };
      const ids = sql.join(
        artistIds.map(id => sql`${id}::uuid`),
        sql`,`,
      );
      const rows = targetRowsSchema.safeParse(
        rowsOf(
          await tx.execute(sql`
   select a.id,a.name,r.title as track,l.title as album,
     exists(select 1 from recording_credits c join music_recordings other on other.id=c.recording_id
            where c.artist_id=a.id and c.role='primary' and c.withdrawn_at is null and c.reviewed_at<=now()
              and c.recording_id<>r.id and
              regexp_replace(lower(other.title),'[^[:alnum:]]','','g')=regexp_replace(lower(r.title),'[^[:alnum:]]','','g')
          ) as "recordingConflict"
   from artists a
     left join music_recordings r on r.id=${recordingId}::uuid
     left join music_releases l on l.id=${releaseId}::uuid where a.id in (${ids})`),
        ),
      );
      if (!rows.success || rows.data.length !== artistIds.length)
        throw new Error("Incomplete primary billing");
      const first = rows.data[0];
      if ((recordingId && !first.track) || (releaseId && !first.album))
        throw new Error("Missing recording or release");
      const target: ResearchTarget = {
        artists: artistIds.map(id => {
          const a = rows.data.find(row => row.id === id);
          if (!a) throw new Error("Missing artist");
          return { id, name: a.name, ...(a.recordingConflict ? { recordingConflict: true } : {}) };
        }),
        recording: recordingId && first.track ? { id: recordingId, title: first.track } : null,
        release: releaseId && first.album ? { id: releaseId, title: first.album } : null,
      };
      const documents = await loadResearchDocuments(tx, ids, target);
      const credits = await loadRecordingLeads(tx, recordingId);
      return {
        state: "research",
        missing,
        blocked,
        discovery: input.discovery,
        target,
        evidence: rankStoryEvidence(target, documents),
        references: reviewRecordingReferences(target, documents),
        credits,
        creditContext: reviewCreditContext(target, credits, documents),
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
