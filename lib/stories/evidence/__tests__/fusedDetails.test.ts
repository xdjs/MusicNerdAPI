import { expect, it } from "vitest";
import { fusedDetails } from "../fusedDetails";

it("keeps a post location separate from a studio and a host separate from a performer", () => {
  expect(fusedDetails("Post tagged Miami", "Banks recorded in Miami.")).toBe(true);
  expect(fusedDetails("Banks hosted a show.", "Banks performed.")).toBe(true);
  expect(fusedDetails("Banks hosted a show.", "Banks hosted the show.")).toBe(false);
});
