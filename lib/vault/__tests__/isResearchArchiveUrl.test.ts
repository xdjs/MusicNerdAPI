import { expect, it } from "vitest";
import { isResearchArchiveUrl } from "../isResearchArchiveUrl";

it("keeps the Bodega tag archive as navigation, not the placement itself", () => {
  expect(isResearchArchiveUrl("https://bodegasync.com/tag/cherele")).toBe(true);
  expect(
    isResearchArchiveUrl("https://bodegasync.com/featured-placement-times-up-by-cherele"),
  ).toBe(false);
});
