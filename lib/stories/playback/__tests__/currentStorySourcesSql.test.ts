import { expect, it } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { currentStorySourcesSql } from "../currentStorySourcesSql";
import { artistId, source } from "./fixture";

it("keeps both branches artist-scoped and binds IDs instead of interpolating strings", () => {
  const q = new PgDialect().sqlToQuery(currentStorySourcesSql([artistId], [source.id]));
  expect(q.params).toContain(artistId);
  expect(q.params).toContain(source.id);
  expect(q.sql).not.toContain(artistId);
  for (const fragment of [
    "v.publication",
    "v.status",
    "s.is_own_post",
    "s.owner_username",
    "s.coauthors",
    "isRetweet",
    "isRepost",
    "sha256",
    "s.caption",
  ]) {
    expect(q.sql).toContain(fragment);
  }
  expect(q.sql).not.toContain("_musicnerdTranscript");
});
it("refuses an unscoped retrieval", () => {
  expect(() => currentStorySourcesSql([], [])).toThrow();
  expect(() => currentStorySourcesSql([artistId], [])).toThrow();
});
it("excludes uploads and generic transcript extracts and binds social account identity", () => {
  const q = new PgDialect().sqlToQuery(currentStorySourcesSql([artistId], [source.id])).sql;
  for (const field of [
    "ownerId",
    "v.type",
    "v.origin",
    "reel_transcript",
    "artist_mapping_exclusions",
    "isPrivate",
    "coauthorProducers",
  ])
    expect(q).toContain(field);
});
it("requires an exact manually verified numeric Instagram account in addition to the handle", () => {
  const q = new PgDialect().sqlToQuery(currentStorySourcesSql([artistId], [source.id])).sql;
  expect(q).toContain("artist_id_mappings");
  expect(q).toContain("m.platform_id=s.raw->>'ownerId'");
  expect(q).toContain("m.confidence='manual'");
  expect(q).toContain("s.raw->>'shortCode'");
});
it("does not treat a scraped video page, API data or a transcript as a cleared description", () => {
  const q = new PgDialect().sqlToQuery(currentStorySourcesSql([artistId], [source.id])).sql;
  for (const text of [
    "v.origin='submission'",
    "v.type='video_description'",
    "v.publication='public'",
    "youtu[.]be",
  ])
    expect(q).toContain(text);
});
it("returns a bounded original page heading independently of the cited body", () => {
  const q = new PgDialect().sqlToQuery(currentStorySourcesSql([artistId], [source.id])).sql;
  expect(q).toMatch(/left\(v\.title,\s*1000\) as heading/i);
  expect(q).toMatch(/null::text as heading/i);
});
it("resolves inherited links through a scoped check without reading a contributor identity", () => {
  const q = new PgDialect().sqlToQuery(currentStorySourcesSql([artistId], [source.id])).sql;
  expect(q).toContain("musicnerd_private.story_inherited_link(v.artist_id,v.id)");
  expect(q).not.toContain("actor_user_id");
  expect(q).toContain("v.status='approved'");
  expect(q).toContain("v.publication='inherit'");
});
