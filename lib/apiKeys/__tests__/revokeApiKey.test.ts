import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("API_KEY_SECRET", "test-secret");

const { client, db } = await vi.hoisted(async () => {
  const { createApiKeysDatabase } = await import("@/lib/apiKeys/__tests__/apiKeysDatabase");
  return createApiKeysDatabase();
});
vi.mock("@/lib/db/db", () => ({ db }));
const { seedUser } = await import("@/lib/apiKeys/__tests__/apiKeysDatabase");
const { createApiKey } = await import("@/lib/apiKeys/createApiKey");
const { findUserIdByApiKey } = await import("@/lib/apiKeys/findUserIdByApiKey");
const { revokeApiKey } = await import("@/lib/apiKeys/revokeApiKey");

beforeEach(async () => client.exec("delete from users"));
afterAll(async () => client.close());

describe("revokeApiKey", () => {
  it("leaves another user's key and a malformed id alone", async () => {
    const userId = await seedUser(client);
    const other = await seedUser(client);
    const { key, apiKey } = await createApiKey(userId, "k");
    await revokeApiKey(apiKey.id, other);
    await revokeApiKey("not-a-uuid", userId);
    expect(await findUserIdByApiKey(key)).toBe(userId);
  });
});
