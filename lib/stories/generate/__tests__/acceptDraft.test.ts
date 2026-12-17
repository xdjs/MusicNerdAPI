import { describe, it, expect, vi } from "vitest";
import { acceptDraft } from "@/lib/stories/generate/acceptDraft";

const citations = [{ index: 3, url: "https://a.com", title: "", text: "", image: null }];
const base = {
  kind: "discovery" as const,
  headline: " H ",
  text: "Play Orquesta Akokán next.",
  citIndex: 3,
};

describe("acceptDraft", () => {
  it("keeps a discovery story naming its recommendation", () => {
    expect(
      acceptDraft({ ...base, recommendedArtist: "Orquesta Akokán" }, citations, "Bio Ritmo"),
    ).toEqual({ ...base, headline: "H", recommendedArtist: "Orquesta Akokán" });
  });

  it("drops a recommendation the copy doesn't name, or one sharing the artist's name", () => {
    expect(
      acceptDraft({ ...base, recommendedArtist: "La Sonora" }, citations, "Bio Ritmo"),
    ).toBeNull();
    expect(
      acceptDraft(
        { ...base, text: "Hear Ritmo Machine.", recommendedArtist: "Ritmo Machine" },
        citations,
        "Bio Ritmo",
      ),
    ).toBeNull();
    expect(acceptDraft({ ...base, recommendedArtist: null }, citations, "Bio Ritmo")).toBeNull();
  });

  it("drops a story citing a page that isn't in the research", () => {
    expect(
      acceptDraft({ ...base, citIndex: 9, recommendedArtist: "Orquesta Akokán" }, citations, "X"),
    ).toBeNull();
  });

  it("clears a recommendation on an artist story", () => {
    expect(
      acceptDraft({ ...base, kind: "artist", recommendedArtist: "Y" }, citations, "X")
        ?.recommendedArtist,
    ).toBeNull();
  });
});

it("explains each writing rule with a fixed reason", () => {
  const draft = { ...base, recommendedArtist: null };
  const reasons: string[] = [];
  const reject = (_: unknown, reason: string) => {
    reasons.push(reason);
    return null;
  };
  for (const d of [
    { ...draft, text: " " },
    draft,
    { ...draft, recommendedArtist: "Missing" },
    { ...draft, recommendedArtist: "Ritmo", text: "Hear Ritmo." },
  ]) {
    expect(acceptDraft(d, citations, "Bio Ritmo", reject)).toBeNull();
  }
  expect(reasons).toEqual([
    "empty_copy",
    "missing_recommendation",
    "recommendation_not_named",
    "recommendation_overlaps_artist",
  ]);
});

it("records a failed writer separately from an editor that abstained", () => {
  const record = vi.fn();
  acceptDraft(
    {
      kind: "artist",
      headline: "",
      text: "",
      recommendedArtist: null,
      citIndex: 1,
      writerFailed: true,
    },
    [],
    "Low",
    record,
  );
  expect(record).toHaveBeenCalledWith(expect.anything(), "writer_failed");
});
