import type { PGlite } from "@electric-sql/pglite";
import { ids } from "@/lib/db/__tests__/adminReadsDatabase";

/** The activity event behind the pending submitted source. */
export const activity = "20000000-0000-4000-8000-000000000001";

/**
 * Seeds one pending item of each review type, plus rows the queue must skip:
 * an approved link, a processed link, a Discord ping, an approved source and
 * an approved correction.
 *
 * @param client - The test database's client.
 */
export async function seedReviewQueue(client: PGlite): Promise<void> {
  await client.exec(`
    insert into ugcresearch(id, origin, created_at, accepted, ugc_url, site_name, artist_id, date_processed, user_id) values
      ('30000000-0000-4000-8000-000000000001', 'submission', '2026-10-28T10:00:00', false, 'https://instagram.com/bioritmo', 'instagram', '${ids.artist}', null, '${ids.user}'),
      ('30000000-0000-4000-8000-000000000002', 'research', '2026-10-28T09:00:00', true, 'https://x.com/bioritmo', 'x', '${ids.artist}', null, null),
      ('30000000-0000-4000-8000-000000000003', 'submission', '2026-10-28T08:00:00', false, 'https://tiktok.com/@b', 'tiktok', '${ids.artist}', '2026-10-28T08:30:00', null),
      ('30000000-0000-4000-8000-000000000004', 'unknown', '2026-10-28T07:00:00', false, null, 'ugc_discord_ping', '${ids.artist}', null, null);
    insert into artist_activity_events(id, artist_id, actor_user_id, actor_kind, action, trigger, created_at) values
      ('${activity}', '${ids.otherArtist}', '${ids.otherUser}', 'user', 'source_added', 'submission', '2026-10-27T00:00:00Z');
    insert into artist_vault_sources(id, artist_id, url, title, status, origin, activity_id, created_at) values
      ('40000000-0000-4000-8000-000000000001', '${ids.otherArtist}', 'https://example.com/celia', 'Celia interview', 'pending', 'submission', '${activity}', '2026-10-27T00:00:00Z'),
      ('40000000-0000-4000-8000-000000000002', '${ids.artist}', 'https://example.com/approved', 'Old', 'approved', 'research', null, '2026-10-26T00:00:00Z');
    insert into artist_bio_corrections(id, artist_id, user_id, reason, details, source_url, bio_snapshot, status, created_at) values
      ('50000000-0000-4000-8000-000000000001', '${ids.artist}', '${ids.user}', 'Wrong city', 'From Richmond, VA', 'https://example.com/src', 'Salsa from Miami.', 'pending', '2026-10-26T12:00:00Z'),
      ('50000000-0000-4000-8000-000000000002', '${ids.artist}', '${ids.user}', 'Done', null, null, null, 'approved', '2026-10-25T00:00:00Z');
  `);
}
