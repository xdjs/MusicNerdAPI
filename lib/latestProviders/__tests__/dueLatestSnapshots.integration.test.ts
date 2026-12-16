import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { LatestProviderItem } from "../types";

const client = new PGlite();
const driver = drizzle(client);
vi.mock("@/lib/db/db", () => ({
  db: {
    execute: async (q: Parameters<typeof driver.execute>[0]) => (await driver.execute(q)).rows,
  },
}));
const { listDueLatestSnapshots } = await import("../listDueLatestSnapshots");
const { saveLatestSnapshot } = await import("../saveLatestSnapshot");

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const items = [{ card: { id: "c" }, original: {} }] as unknown as LatestProviderItem[];
const address = `0x${"A".repeat(40)}`;
const row = async () =>
  (await client.query<Record<string, unknown>>("select * from artist_latest_provider_snapshots"))
    .rows[0];

beforeAll(async () => {
  await client.exec(
    `create table artists(id uuid primary key,spotify text,deezer text,inprocess text);create table artist_latest_provider_snapshots(artist_id uuid,provider text,account_id text,items jsonb,checked_at timestamptz,last_attempt_at timestamptz,status text,primary key(artist_id,provider));`,
  );
}, 30000);
beforeEach(() => client.exec("delete from artist_latest_provider_snapshots;delete from artists"));
afterAll(() => client.close());

describe("listDueLatestSnapshots", () => {
  it("lists never-saved artists first, then the longest unchecked, and skips recent ones", async () => {
    await client.exec(`insert into artists(id,deezer) values('${id(1)}','1'),('${id(2)}','2'),('${id(3)}','3'),('${id(4)}',' 4 '),('${id(5)}','5');
      insert into artist_latest_provider_snapshots select a.id,'deezer',a.deezer,'[]',now(),now()-s.age,s.status from artists a
      join (values('1',interval '9 days','checked'),('2',interval '2 days','failed'),('3',interval '2 days','checked'),('5',interval '1 hour','failed')) s(d,age,status) on s.d=a.deezer`);
    expect(await listDueLatestSnapshots("deezer", 10)).toEqual([
      { artistId: id(4), accountId: "4" },
      { artistId: id(1), accountId: "1" },
      { artistId: id(2), accountId: "2" },
    ]);
    expect(await listDueLatestSnapshots("deezer", 1)).toHaveLength(1);
  });

  it("never lists an ID the provider check would refuse", async () => {
    await client.exec(
      `insert into artists values('${id(1)}','short','0','javascript:${address}'),('${id(2)}',null,null,null),('${id(3)}','${"a".repeat(22)}','9','https://www.inprocess.world/${address}/?x=1')`,
    );
    expect(await listDueLatestSnapshots("spotify", 9)).toEqual([
      { artistId: id(3), accountId: "a".repeat(22) },
    ]);
    expect(await listDueLatestSnapshots("deezer", 9)).toHaveLength(1);
    expect(await listDueLatestSnapshots("inprocess", 9)).toEqual([
      { artistId: id(3), accountId: address.toLowerCase() },
    ]);
  });

  it("lists an artist again when their account changes", async () => {
    await client.exec(
      `insert into artists(id,deezer) values('${id(1)}','2');insert into artist_latest_provider_snapshots values('${id(1)}','deezer','1','[]',now(),now(),'checked')`,
    );
    expect(await listDueLatestSnapshots("deezer", 9)).toHaveLength(1);
  });
});

describe("saveLatestSnapshot", () => {
  beforeEach(() => client.exec(`insert into artists(id,deezer) values('${id(1)}','1')`));

  it("keeps the last good items when a later check fails", async () => {
    await saveLatestSnapshot(id(1), "deezer", "1", items);
    const { checked_at: checkedAt } = await row();
    await saveLatestSnapshot(id(1), "deezer", "1", null);
    expect(await row()).toMatchObject({ items, status: "failed", checked_at: checkedAt });
    await saveLatestSnapshot(id(1), "deezer", "1", []);
    expect(await row()).toMatchObject({ items: [], status: "checked" });
  });

  it("records a first failure as never checked", async () => {
    await saveLatestSnapshot(id(1), "deezer", "1", null);
    expect(await row()).toMatchObject({ items: [], status: "failed", checked_at: null });
  });

  it("drops another account's items, and writes nothing for a disconnected one", async () => {
    await saveLatestSnapshot(id(1), "deezer", "1", items);
    await client.exec("update artists set deezer='2'");
    await saveLatestSnapshot(id(1), "deezer", "1", []);
    expect(await row()).toMatchObject({ account_id: "1", items });
    await saveLatestSnapshot(id(1), "deezer", "2", null);
    expect(await row()).toMatchObject({ account_id: "2", items: [], checked_at: null });
  });
});
