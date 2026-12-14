import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/lib/db/schema";

/**
 * An in-memory Postgres with `users` and `api_keys` as MusicNerdDatabase's
 * `api_keys` migration creates it. Tests mock `@/lib/db/db` with the returned `db`.
 *
 * @returns The PGlite client (to seed and close) and a Drizzle instance over it.
 */
export async function createApiKeysDatabase() {
  const client = new PGlite();
  await client.exec(`
    create table users(id uuid primary key default gen_random_uuid());
    create table api_keys(
      id uuid primary key default gen_random_uuid() not null,
      user_id uuid not null references users(id) on delete cascade,
      name text not null,
      key_hash text not null constraint api_keys_key_hash unique,
      created_at timestamptz default now() not null,
      revoked_at timestamptz
    );
  `);
  return { client, db: drizzle(client, { schema }) };
}

/**
 * Seeds a user.
 *
 * @param client - The PGlite client.
 * @returns The user's id.
 */
export async function seedUser(client: PGlite): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    "insert into users default values returning id",
  );
  return rows[0].id;
}
