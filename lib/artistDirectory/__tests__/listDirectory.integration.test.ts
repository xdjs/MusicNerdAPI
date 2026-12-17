import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

const client = new PGlite();
vi.mock("@/lib/db/db", () => ({ db: drizzle(client) }));
const { listDirectory } = await import("@/lib/artistDirectory/listDirectory");

const [first, second, third] = [1, 2, 3].map(n => `00000000-0000-4000-8000-00000000000${n}`);
beforeAll(async () => {
  await client.exec(`create table artists(id uuid,updated_at timestamptz);
insert into artists values('${third}','2026-10-03Z'),('${first}','2026-10-01 12:00:00Z'),('${second}','2026-10-02Z');`);
}, 120_000);
afterAll(() => client.close());

it("pages through the artists in id order, with the total", async () => {
  expect(await listDirectory(2, 0)).toEqual({
    total: 3,
    artists: [
      { id: first, updatedAt: "2026-10-01T12:00:00.000Z" },
      { id: second, updatedAt: "2026-10-02T00:00:00.000Z" },
    ],
  });
  expect((await listDirectory(2, 2)).artists.map(artist => artist.id)).toEqual([third]);
  expect(await listDirectory(2, 4)).toEqual({ total: 3, artists: [] });
});
