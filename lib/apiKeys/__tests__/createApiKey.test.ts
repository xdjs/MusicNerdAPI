import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const { client, db } = await vi.hoisted(async () => {
  const { createApiKeysDatabase } = await import("@/lib/apiKeys/__tests__/apiKeysDatabase");
  return createApiKeysDatabase();
});
vi.mock("@/lib/db/db", () => ({ db }));
const { seedUser } = await import("@/lib/apiKeys/__tests__/apiKeysDatabase");
const { createApiKey } = await import("@/lib/apiKeys/createApiKey");

beforeEach(async () => client.exec("delete from users"));
afterAll(async () => client.close());

describe("createApiKey", () => {
  it("returns the key once and stores only its SHA-256", async () => {
    const userId = await seedUser(client);
    const { key, apiKey } = await createApiKey(userId, "SleeveNote server");
    expect(key).toMatch(/^mn_key_/);
    expect(apiKey).toEqual({
      id: expect.any(String),
      name: "SleeveNote server",
      createdAt: expect.any(String),
    });
    const { rows } = await client.query<{ key_hash: string }>("select key_hash from api_keys");
    expect(rows[0].key_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0].key_hash).not.toContain(key);
  });
});
