import { expect, it } from "vitest";
import { artistPassages } from "../artistPassages";
import type { ArtistDocument } from "../types";

const event =
  "After a cable snapped, Low recorded the entire chorus on a borrowed cassette deck. Alan ran the tape backwards.";
const intro = "Low ticket office season. ".repeat(600);
const page = (text: string, url = "https://label.example/bio"): ArtistDocument => ({
  url,
  text,
  title: "Low",
  image: null,
});

it("searches beyond both prefixes and returns an exact interval of the original", () => {
  const text = intro + "\r\n\r\n" + event;
  const found = artistPassages("Low", [page(text)]).find(p => p.text.includes(event))!;
  expect(found.origin.start).toBeGreaterThan(10000);
  expect(found.text).toBe(text.slice(found.origin.start, found.origin.end));
  expect(found.origin.digest).toHaveLength(64);
  expect(found.index).toBeGreaterThan(0);
});

it("keeps a late event on a continuous page and its speaker even under a tight limit", () => {
  const text = intro + event;
  const [lead] = artistPassages("Low", [page(text)], 2100);
  expect(lead.text).toContain(event);
  expect(lead.text).toBe(text.slice(lead.origin.start, lead.origin.end));
  expect(lead.text.length).toBeLessThanOrEqual(2100);
});

it("keeps different sources in play and suppresses duplicate text and unsafe citations", () => {
  const second = "Low built a small booth around a noisy fan and turned its hum into a recording.";
  const picks = artistPassages("Low", [
    page(event, "https://site.example/?token=a"),
    page(event, "https://open.spotify.com/album/a"),
    page(event),
    page(event, "https://other.example/a"),
    page(second, "https://other.example/b"),
    {
      ...page(second + " another band"),
      title: "Different",
      text: "Other musicians recorded their first song on a borrowed guitar.",
    },
  ]);
  expect(picks.map(p => p.text)).toEqual([event, second]);
  expect(picks.map(p => p.index)).toEqual([1, 2]);
});

it("keeps the physical page and revision for an approved upload", () => {
  const vault = { sourceId: "10000000-0000-4000-8000-000000000001", revision: "current" };
  const [p] = artistPassages("Low", [{ ...page(event), locator: "p.34", vault }]);
  expect(p.origin).toMatchObject({ vault, locator: "p.34", start: 0, end: event.length });
});

it("respects a global byte bound and keeps the end of a long artist document in competition", () => {
  const pages = Array.from({ length: 100 }, (_, i) =>
    page("Low announced live dates. " + "Music 🎶 ".repeat(100) + i),
  );
  pages.push(page(event));
  const leads = artistPassages("Low", pages, 6000);
  expect(leads[0].text).toContain(event);
  expect(leads.reduce((sum, p) => sum + Buffer.byteLength(p.text), 0)).toBeLessThanOrEqual(6000);
});

it("will not attribute a distant review of someone else to a musician mentioned once on a roundup page", () => {
  const [first, ...rest] = artistPassages("Low", [
    {
      ...page(
        "Low performed on Tuesday. " +
          "Local events. ".repeat(190) +
          event.replace("Low", "Another band"),
      ),
      title: "Gigs this week",
    },
  ]);
  expect(first.text).toContain("Low");
  expect(rest).toHaveLength(0);
});
