import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("API_KEY_SECRET", "test-secret");

const { client, db } = await vi.hoisted(async () => {
  const { createApiKeysDatabase } = await import("@/lib/apiKeys/__tests__/apiKeysDatabase");
  return createApiKeysDatabase();
});
vi.mock("@/lib/db/db", () => ({ db }));
const { seedUser } = await import("@/lib/apiKeys/__tests__/apiKeysDatabase");
const { createApiKey } = await import("@/lib/apiKeys/createApiKey");
const { listApiKeys } = await import("@/lib/apiKeys/listApiKeys");
const { revokeApiKey } = await import("@/lib/apiKeys/revokeApiKey");

beforeEach(async () => client.exec("delete from users"));
afterAll(async () => client.close());

describe("listApiKeys", () => {
  it("lists the user's live keys, newest first, and no one else's", async () => {
    const userId = await seedUser(client);
    const other = await seedUser(client);
    const first = await createApiKey(userId, "first");
    await client.exec("update api_keys set created_at = now() - interval '1 minute'");
    await createApiKey(userId, "second");
    await createApiKey(other, "theirs");
    const revoked = await createApiKey(userId, "revoked");
    await revokeApiKey(revoked.apiKey.id, userId);
    expect((await listApiKeys(userId)).map(k => k.name)).toEqual(["second", "first"]);
    expect((await listApiKeys(userId))[1]).toEqual({
      ...first.apiKey,
      createdAt: expect.any(String),
    });
  });
});
