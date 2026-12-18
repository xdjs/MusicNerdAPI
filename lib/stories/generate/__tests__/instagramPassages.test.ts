import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { artistPassages } from "../artistPassages";
import { INSTAGRAM_PASSAGE_LIMIT } from "../const";
import { passageOriginSchema, storiesJobStateSchema } from "../schemas";
import type { ArtistDocument } from "../types";

const event =
  "After a cable snapped, Low recorded the entire chorus on a borrowed cassette deck. Alan ran the tape backwards.";
const clean =
  "I wrote this song in my grandmother's kitchen in 2019 and recorded her old piano for the intro.";
const caption = (text: string, id: number): ArtistDocument => ({
  url: `https://www.instagram.com/p/Code${id}/`,
  title: "@low on Instagram",
  image: null,
  text,
  instagram: {
    postId: String(id),
    handle: "low",
    postedAt: "2024-05-01T12:00:00.000000Z",
    revision: createHash("sha256").update(text).digest("hex"),
  },
});

it("keeps the permalink, post, handle, date, caption revision and exact offsets of a caption", () => {
  const doc = caption(`  ${clean}\n`, 1);
  const [p, ...rest] = artistPassages("Low", [doc]);
  expect(rest).toEqual([]);
  expect(p).toMatchObject({ url: doc.url, title: "@low on Instagram", image: null, text: clean });
  expect(p.origin).toEqual({
    digest: doc.instagram!.revision,
    instagram: doc.instagram,
    start: 2,
    end: 2 + clean.length,
  });
  expect(doc.text.slice(p.origin.start, p.origin.end)).toBe(clean);
  expect(passageOriginSchema.parse(p.origin)).toEqual(p.origin);
});

it("keeps old checkpoints readable and carries the new origin through a saved job", () => {
  const [p] = artistPassages("Low", [caption(clean, 1)]);
  const old = { start: 0, end: 50, digest: "a".repeat(64) };
  const state = storiesJobStateSchema.parse({
    phase: "check",
    drafts: [],
    research: {
      artistName: "Low",
      lore: "",
      passageCount: 2,
      citations: [
        p,
        { index: 2, url: "https://e.org", title: "", text: "", image: null, origin: old },
      ],
    },
  });
  expect(state.research.citations[0].origin).toEqual(p.origin);
  expect(state.research.citations[1].origin).toEqual(old);
});

it("drops a caption whose text is not the revision that was read", () => {
  const doc = caption(clean, 1);
  doc.instagram!.revision = "f".repeat(64);
  expect(artistPassages("Low", [doc])).toEqual([]);
});

it("takes an Instagram post only from the caption reader, never from a saved or searched page", () => {
  const pages = ["https://www.instagram.com/p/Code1/", "https://instagram.com/low/reel/Code2"].map(
    url => ({ url, title: "Low", image: null, text: event }),
  );
  const vault = { sourceId: "10000000-0000-4000-8000-000000000001", revision: "current" };
  expect(artistPassages("Low", [...pages, { ...pages[0], vault }])).toEqual([]);
});

it("keeps articles and PDFs represented beside a pile of story-like captions", () => {
  const captions = Array.from({ length: 100 }, (_, i) =>
    caption(
      `I wrote and recorded demo number ${i} in 2019 in my kitchen, then produced it and played every part.`,
      i,
    ),
  );
  const article = {
    url: "https://label.example/bio",
    title: "Low",
    image: null,
    text: "Low ticket office season. ".repeat(600) + event,
  };
  const pdf = {
    url: "https://label.example/book.pdf",
    title: "Book",
    image: null,
    text: "Low built a small booth around a noisy fan.",
    locator: "p.3",
    vault: { sourceId: "10000000-0000-4000-8000-000000000001", revision: "current" },
  };
  const picks = artistPassages("Low", [...captions, article, pdf]);
  expect(picks.filter(p => p.origin.instagram)).toHaveLength(INSTAGRAM_PASSAGE_LIMIT);
  expect(INSTAGRAM_PASSAGE_LIMIT).toBeLessThanOrEqual(16);
  expect(picks.some(p => p.url === article.url && p.text.includes(event))).toBe(true);
  expect(picks.some(p => p.url === pdf.url)).toBe(true);
  expect(picks.map(p => p.index)).toEqual(picks.map((_, i) => i + 1));
});

it("drops announcements and ranks a story with promotional copy nearby below a clean one", () => {
  const mixed =
    "I wrote the bridge on a night bus in 2018 and recorded it on my phone. Out now, link in bio.";
  const promo =
    "My new single is OUT NOW everywhere!! Link in bio, tickets on sale Friday, tour dates below.";
  const hype = "New music Friday 🔥🔥🔥 who is ready for this one?? Turn your notifications on!!";
  const picks = artistPassages(
    "Low",
    [promo, hype, mixed, clean].map((text, i) => caption(text, i)),
  );
  expect(picks.map(p => p.text)).toEqual([clean, mixed]);
});
