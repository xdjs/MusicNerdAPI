import { expect, it, vi } from "vitest";
import { selectVerifiedStories } from "../selectVerifiedStories";
import type { StoryDraft } from "../types";

const item = (index: number, kind: StoryDraft["kind"] = "track") => ({
  page: { index, title: "", url: "https://example.org/" + index, text: "text", image: null },
  draft: { kind, citIndex: index, headline: "A", text: "B", recommendedArtist: null },
});

it("keeps distinct song evidence and records the reason for each omission", () => {
  const reject = vi.fn();
  const cards = [item(1), item(1), item(2), item(3), item(4), item(5)];
  expect(selectVerifiedStories(cards, "track", true, reject)).toEqual([
    item(1),
    item(2),
    item(3),
    item(4),
  ]);
  expect(reject.mock.calls.map(([, reason]) => reason)).toEqual([
    "duplicate_source",
    "not_selected",
  ]);
});

it("retains the legacy release order for mixed packets", () => {
  const artist = item(2, "artist");
  expect(selectVerifiedStories([item(1), artist], "track", false, vi.fn())).toEqual([
    artist,
    item(1),
  ]);
});
