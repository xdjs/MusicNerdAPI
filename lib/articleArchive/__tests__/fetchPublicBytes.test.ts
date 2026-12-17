import { beforeEach, it, expect, vi } from "vitest";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { fetchPublicBytes } from "../fetchPublicBytes";

const m = vi.hoisted(() => ({ dns: vi.fn(), send: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup: m.dns }));
vi.mock("node:https", () => ({ request: m.send }));
beforeEach(() => {
  vi.resetAllMocks();
  m.dns.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
});
const url = "https://cdn.example/photo";
function respond(
  data: Buffer,
  status = 200,
  headers: Record<string, string> = { "content-type": "image/jpeg" },
) {
  m.send.mockImplementationOnce((_url, opts, cb) => {
    const req = new EventEmitter();
    expect(opts.agent).toBe(false);
    return Object.assign(req, {
      end: () => cb(Object.assign(Readable.from([data]), { headers, statusCode: status })),
    });
  });
}
it("resolves every hop, pins the address, and blocks redirects to private or signed URLs", async () => {
  for (const location of ["http://127.0.0.1/a", "https://example.org/signed?token=private"]) {
    respond(Buffer.alloc(0), 302, { location });
    expect((await fetchPublicBytes(url, 2000, "image")).status).toBe("blocked");
  }
  expect(m.send).toHaveBeenCalledTimes(2);
  const done = vi.fn();
  m.send.mock.calls[0][1].lookup("cdn.example", {}, done);
  expect(done).toHaveBeenCalledWith(null, "93.184.216.34", 4);
});
it("bounds media bodies and never returns a partial success", async () => {
  respond(Buffer.alloc(5000001));
  expect(await fetchPublicBytes(url, 2000, "image")).toEqual({
    status: "too_large",
    httpStatus: 200,
  });
  respond(Buffer.alloc(5), 200, { "content-type": "text/html" });
  expect((await fetchPublicBytes(url, 2000, "image")).status).toBe("unsupported");
  respond(Buffer.alloc(9000));
  expect(await fetchPublicBytes(url, 2000, "image")).toMatchObject({
    status: "ready",
    mime: "image/jpeg",
    finalUrl: url,
  });
});
it("blocks mixed DNS and rejects image bytes for article requests", async () => {
  m.dns.mockResolvedValueOnce([
    { address: "93.184.216.34", family: 4 },
    { address: "::1", family: 6 },
  ]);
  expect((await fetchPublicBytes(url, 2000, "article")).status).toBe("blocked");
  expect(m.send).not.toHaveBeenCalled();
  respond(Buffer.alloc(5001));
  expect((await fetchPublicBytes(url, 2000, "article")).status).toBe("unsupported");
});
it("refuses a redirect to a signed image or an upload before contacting the next host", async () => {
  for (const location of [
    "https://cdn.example/photo.jpg?sig=abc",
    "https://example.org/storage/v1/object/public/file",
  ]) {
    respond(Buffer.alloc(0), 302, { location });
    expect((await fetchPublicBytes(url, 2000, "image")).status).toBe("blocked");
  }
  expect(m.send).toHaveBeenCalledTimes(2);
});
