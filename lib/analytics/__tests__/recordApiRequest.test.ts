import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const m = vi.hoisted(() => ({ caller: vi.fn(), execute: vi.fn() }));
vi.mock("@/lib/analytics/findCaller", () => ({ findCaller: m.caller }));
vi.mock("@/lib/db/db", () => ({ db: { execute: m.execute } }));
const { recordApiRequest } = await import("@/lib/analytics/recordApiRequest");

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.caller.mockResolvedValue("u1");
  m.execute.mockResolvedValue([]);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("recordApiRequest", () => {
  it("writes the method, the path without its query, and the caller", async () => {
    await recordApiRequest(new Request("https://api/api/artist/a/stories?x=1", { method: "POST" }));
    const { text, params } = renderSql(m.execute.mock.calls[0][0]);
    expect(text).toContain("insert into api_requests (method, path, user_id)");
    expect(params).toEqual(["POST", "/api/artist/a/stories", "u1"]);
  });

  it("logs and swallows a failure", async () => {
    m.execute.mockRejectedValueOnce(new Error("db down"));
    await expect(recordApiRequest(new Request("https://api/api/x"))).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });
});
