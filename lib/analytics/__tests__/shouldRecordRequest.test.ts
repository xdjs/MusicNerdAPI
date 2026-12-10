import { describe, it, expect } from "vitest";
import { shouldRecordRequest } from "@/lib/analytics/shouldRecordRequest";

const req = (method: string, path: string) => new Request(`https://api${path}`, { method });

describe("shouldRecordRequest", () => {
  it("records API and MCP calls", () => {
    expect(shouldRecordRequest(req("POST", "/api/artist/a/stories"))).toBe(true);
    expect(shouldRecordRequest(req("POST", "/mcp"))).toBe(true);
  });

  it("skips CORS preflights", () => {
    expect(shouldRecordRequest(req("OPTIONS", "/api/artist/a/stories"))).toBe(false);
  });

  it("skips the per-minute scheduler", () => {
    expect(shouldRecordRequest(req("GET", "/api/research/advance"))).toBe(false);
  });

  it("still records a person's research step", () => {
    expect(shouldRecordRequest(req("POST", "/api/research/advance"))).toBe(true);
  });
});
