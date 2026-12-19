import { describe, it, expect } from "vitest";
import { X_PLATFORM } from "@/lib/validateLink/xPlatform";

describe("X_PLATFORM", () => {
  it.each([
    "https://x.com/musicnerd",
    "https://www.x.com/musicnerd/",
    "https://mobile.x.com/musicnerd?s=20",
    "http://twitter.com/Music_Nerd1",
    "https://x.com/musicnerd/status/1",
  ])("reads %s", url => expect(X_PLATFORM.regex.test(url)).toBe(true));

  it.each([
    "https://x.com/",
    "https://x.com/more_than_fifteen_chars",
    "https://dropbox.com/musicnerd",
    "https://x.com.example.test/musicnerd",
    "https://example.test/?u=https://x.com/musicnerd",
  ])("does not read %s", url => expect(X_PLATFORM.regex.test(url)).toBe(false));
});
