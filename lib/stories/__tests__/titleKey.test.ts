import { describe, it, expect } from "vitest";
import { titleKey } from "@/lib/stories/titleKey";

describe("titleKey", () => {
  it("trims, lowercases and collapses inner spaces", () => {
    expect(titleKey("  Puerta  del Sur ")).toBe("puerta del sur");
  });

  it("keeps punctuation, so different titles stay different", () => {
    expect(titleKey("HUMBLE.")).toBe("humble.");
  });
});
