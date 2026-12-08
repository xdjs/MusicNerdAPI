import { describe, it, expect } from "vitest";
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
