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

describe("findUserIdByApiKey", () => {
  it("maps a live key to its user, and a revoked or unknown key to null", async () => {
    const userId = await seedUser(client);
    const { key, apiKey } = await createApiKey(userId, "k");
    expect(await findUserIdByApiKey(key)).toBe(userId);
    expect(await findUserIdByApiKey("nerd_sk_unknown")).toBeNull();
    await revokeApiKey(apiKey.id, userId);
    expect(await findUserIdByApiKey(key)).toBeNull();
  });
});
