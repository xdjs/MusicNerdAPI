import { describe, it, expect, vi, afterEach } from "vitest";
import { COUNTERPART_REQUEST_TIMEOUT_MS } from "@/lib/musicbrainz/const";
import { counterpartTimeout } from "@/lib/musicbrainz/counterpartTimeout";

afterEach(() => vi.useRealTimers());

describe("counterpartTimeout", () => {
  it("caps at the per-request timeout, shrinks to the budget left, and never goes below 1", () => {
    vi.useFakeTimers({ now: 1_000 });
    expect(counterpartTimeout(1_000 + COUNTERPART_REQUEST_TIMEOUT_MS * 10)).toBe(
      COUNTERPART_REQUEST_TIMEOUT_MS,
    );
    expect(counterpartTimeout(1_050)).toBe(Math.min(50, COUNTERPART_REQUEST_TIMEOUT_MS));
    expect(counterpartTimeout(500)).toBe(1);
  });
});
