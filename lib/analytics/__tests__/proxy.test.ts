import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, type NextFetchEvent } from "next/server";

const m = vi.hoisted(() => ({ record: vi.fn() }));
vi.mock("@/lib/analytics/recordApiRequest", () => ({ recordApiRequest: m.record }));
const { proxy, config } = await import("@/proxy");

const event = () => ({ waitUntil: vi.fn() }) as unknown as NextFetchEvent & { waitUntil: any };

beforeEach(() => {
  m.record.mockReset();
  m.record.mockResolvedValue(undefined);
});

describe("proxy", () => {
  it("records the call after the response and passes it through", () => {
    const e = event();
    const request = new NextRequest("https://api/api/artist/a/stories", { method: "POST" });
    const res = proxy(request, e);
    expect(m.record).toHaveBeenCalledWith(request);
    expect(e.waitUntil).toHaveBeenCalledTimes(1);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("skips CORS preflights", () => {
    const e = event();
    proxy(new NextRequest("https://api/api/x", { method: "OPTIONS" }), e);
    expect(m.record).not.toHaveBeenCalled();
    expect(e.waitUntil).not.toHaveBeenCalled();
  });

  it("skips the per-minute scheduler", () => {
    const e = event();
    proxy(new NextRequest("https://api/api/research/advance", { method: "GET" }), e);
    expect(m.record).not.toHaveBeenCalled();
    expect(e.waitUntil).not.toHaveBeenCalled();
  });

  it("matches the API and MCP only", () => {
    expect(config.matcher).toEqual(["/api/:path*", "/mcp/:path*", "/mcp"]);
  });
});
