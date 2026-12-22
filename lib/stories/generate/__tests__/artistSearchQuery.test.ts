import { expect, it } from "vitest";
import { artistSearchQuery } from "../artistSearchQuery";

it("asks for interviews and profiles that name the artist exactly", () => {
  expect(artistSearchQuery("10cc")).toBe(
    '"10cc" musician interview profile recording stories collaborators',
  );
});
