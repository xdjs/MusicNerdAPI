import { it, expect } from "vitest";
import { pinnedRequest } from "../pinnedRequest";
it("rejects nonpublic URLs before opening a socket", async () => {
  for (const value of [
    "http://[::1]/",
    "file:///x",
    "https://admin@example.org",
    "https://example.org:5000/",
    "http://169.254.169.254",
    "http://localhost/?key=private",
  ]) {
    expect(await pinnedRequest(new URL(value), AbortSignal.timeout(2000), "text/html")).toBeNull();
  }
});
