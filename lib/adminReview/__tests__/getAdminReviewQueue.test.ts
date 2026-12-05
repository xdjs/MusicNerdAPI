import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { activity, seedReviewQueue } from "@/lib/adminReview/__tests__/seedReviewQueue";
import { createAdminReadsDatabase, ids } from "@/lib/db/__tests__/adminReadsDatabase";

const test = await createAdminReadsDatabase();
vi.mock("@/lib/db/db", () => ({
  get db() {
    return test.db;
  },
}));
const { getAdminReviewQueue } = await import("@/lib/adminReview/getAdminReviewQueue");

beforeAll(() => seedReviewQueue(test.client));
afterAll(() => test.client.close());

describe("getAdminReviewQueue", () => {
  it("lists every pending link, source and correction, newest first, with counts", async () => {
    const queue = await getAdminReviewQueue({ type: "all", query: "", page: 1 });
    expect(queue.items.map(i => [i.type, i.id])).toEqual([
      ["links", "30000000-0000-4000-8000-000000000001"],
      ["sources", "40000000-0000-4000-8000-000000000001"],
      ["corrections", "50000000-0000-4000-8000-000000000001"],
    ]);
    expect(queue.counts).toEqual({ links: 1, sources: 1, corrections: 1 });
    expect(queue.pendingCounts).toEqual({ links: 1, sources: 1, corrections: 1 });
    expect(queue).toMatchObject({
      total: 3,
      page: 1,
      pageSize: 25,
      filters: { type: "all", query: "" },
    });
  });

  it("projects each type's fields", async () => {
    const { items } = await getAdminReviewQueue({ type: "all", query: "", page: 1 });
    expect(items[0]).toEqual({
      type: "links",
      id: "30000000-0000-4000-8000-000000000001",
      artistId: ids.artist,
      artistName: "Bio Ritmo",
      title: "instagram",
      url: "https://instagram.com/bioritmo",
      createdAt: expect.stringContaining("2026-10-28 10:00:00"),
      origin: "user",
      actorKind: "user",
      actorName: "salsero",
      actorId: ids.user,
      activityId: null,
      trigger: null,
      bioSnapshot: null,
      details: null,
      reason: null,
    });
    expect(items[1]).toMatchObject({
      origin: "user",
      activityId: activity,
      trigger: "submission",
      actorName: "hidden_fan",
    });
    expect(items[2]).toMatchObject({
      title: "Wrong city",
      url: "https://example.com/src",
      bioSnapshot: "Salsa from Miami.",
      details: "From Richmond, VA",
      reason: "Wrong city",
    });
  });

  it("filters by type, keeping every type's count", async () => {
    const queue = await getAdminReviewQueue({ type: "corrections", query: "", page: 1 });
    expect(queue.items.map(i => i.type)).toEqual(["corrections"]);
    expect(queue.total).toBe(1);
    expect(queue.counts).toEqual({ links: 1, sources: 1, corrections: 1 });
  });

  it("searches the artist, text and contributor; pending counts ignore the search", async () => {
    const queue = await getAdminReviewQueue({ type: "all", query: "celia", page: 1 });
    expect(queue.items.map(i => i.id)).toEqual(["40000000-0000-4000-8000-000000000001"]);
    expect(queue.counts).toEqual({ links: 0, sources: 1, corrections: 0 });
    expect(queue.pendingCounts).toEqual({ links: 1, sources: 1, corrections: 1 });
    expect((await getAdminReviewQueue({ type: "all", query: "fan@example", page: 1 })).total).toBe(
      2,
    );
  });

  it("takes LIKE wildcards literally", async () => {
    expect((await getAdminReviewQueue({ type: "all", query: "%", page: 1 })).total).toBe(0);
  });

  it("answers the last page past the end", async () => {
    expect((await getAdminReviewQueue({ type: "all", query: "", page: 5 })).page).toBe(1);
  });
});
