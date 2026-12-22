import { expect, it } from "vitest";
import { songLeftoverPassages } from "../songLeftoverPassages";

it("keeps only the passages that do not name the song", () => {
  const about =
    "Low wrote Lullaby in a bus shelter in Minnesota, on a borrowed tape recorder, over one cold week in March.";
  const other =
    "Low recorded their first single in a church basement with a neighbour playing the organ for an afternoon.";
  const documents = [about, other].map((text, i) => ({
    title: "Low interview",
    url: "https://example.org/" + i,
    image: null,
    text,
  }));
  expect(songLeftoverPassages("Low", documents, "Lullaby").map(p => p.text)).toEqual([other]);
});
