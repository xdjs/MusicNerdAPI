import { describe, it, expect, vi, beforeEach } from "vitest";

const mock = vi.hoisted(() => ({ execute: vi.fn(), activity: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: { transaction: mock.transaction } }));
vi.mock("@/lib/activity/recordArtistActivity", () => ({ recordArtistActivity: mock.activity }));
const { setSourcePublication } = await import("@/lib/vaultSources/setSourcePublication");

const tx = { execute: mock.execute };
const input = {
  artistId: "a1",
  sourceId: "s1",
  userId: "admin1",
  publication: "public" as const,
  expectedUpdatedAt: "2026-10-28T18:02:11.512Z",
};
const sqlText = (call: number) =>
  (mock.execute.mock.calls[call][0] as { queryChunks: unknown[] }).queryChunks
    .map(c => (typeof c === "object" && c && "value" in c ? (c.value as string[]).join("") : "?"))
    .join("");

beforeEach(() => {
  vi.clearAllMocks();
  mock.transaction.mockImplementation((fn: (t: typeof tx) => unknown) => fn(tx));
});

/** Admin lock, artist lock, then the source revision read; then the update. */
function rows(...results: unknown[][]) {
  for (const r of results) mock.execute.mockResolvedValueOnce(r);
}

describe("setSourcePublication", () => {
  it("changes the decision, records it as the admin, and returns the new revision", async () => {
    rows(
      [{ is_admin: true }],
      [],
      [{ publication: "inherit" }],
      [{ updated_at: "2026-12-05T20:14:03.118Z" }],
    );
    expect(await setSourcePublication(input)).toEqual({
      changed: true,
      publication: "public",
      updatedAt: "2026-12-05T20:14:03.118Z",
    });
    expect(sqlText(2)).toContain("status='approved'");
    expect(sqlText(2)).toContain("updated_at is not distinct from");
    expect(sqlText(3)).toContain("update artist_vault_sources set publication=");
    // Text, not a Date: a revision keeps its microseconds for the next request.
    expect(sqlText(2)).toContain("updated_at::text as updated_at");
    expect(sqlText(3)).toContain("returning updated_at::text as updated_at");
    expect(mock.activity).toHaveBeenCalledWith(
      "a1",
      "source_publication_public",
      { userId: "admin1", sourceId: "s1", trigger: "admin_publication:inherit->public" },
      tx,
    );
  });

  it("changes nothing when the source already has the decision", async () => {
    rows(
      [{ is_admin: true }],
      [],
      [{ publication: "public", updated_at: input.expectedUpdatedAt }],
    );
    expect(await setSourcePublication(input)).toEqual({
      changed: false,
      publication: "public",
      updatedAt: input.expectedUpdatedAt,
    });
    expect(mock.execute).toHaveBeenCalledTimes(3);
    expect(mock.activity).not.toHaveBeenCalled();
  });

  it("is null when the source changed since the read or isn't approved", async () => {
    rows([{ is_admin: true }], [], []);
    expect(await setSourcePublication(input)).toBeNull();
    expect(mock.activity).not.toHaveBeenCalled();
  });

  it("throws when the caller stopped being an admin before the lock", async () => {
    rows([{ is_admin: false }]);
    await expect(setSourcePublication(input)).rejects.toThrow("Admin access required");
  });
});
