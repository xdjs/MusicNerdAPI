import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("API_KEY_SECRET", "test-secret");

const { client, db } = await vi.hoisted(async () => {
  const { createApiKeysDatabase } = await import("@/lib/apiKeys/__tests__/apiKeysDatabase");
  return createApiKeysDatabase();
});
vi.mock("@/lib/db/db", () => ({ db }));
const { seedUser } = await import("@/lib/apiKeys/__tests__/apiKeysDatabase");
const { createApiKey } = await import("@/lib/apiKeys/createApiKey");
const { findApiKeyId } = await import("@/lib/apiKeys/findApiKeyId");
const { revokeApiKey } = await import("@/lib/apiKeys/revokeApiKey");

beforeEach(async () => client.exec("delete from users"));
afterAll(async () => client.close());

describe("findApiKeyId", () => {
  it("names the one key, and nothing for a revoked or unknown key", async () => {
    const userId = await seedUser(client);
    const first = await createApiKey(userId, "relay");
    const second = await createApiKey(userId, "another");
    expect(await findApiKeyId(first.key)).toBe(first.apiKey.id);
    expect(await findApiKeyId(second.key)).toBe(second.apiKey.id);
    expect(await findApiKeyId("nerd_sk_unknown")).toBeNull();
    expect(await findApiKeyId("not a key")).toBeNull();
    await revokeApiKey(first.apiKey.id, userId);
    expect(await findApiKeyId(first.key)).toBeNull();
  });
});
