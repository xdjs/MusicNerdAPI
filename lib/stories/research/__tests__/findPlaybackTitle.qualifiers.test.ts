import { expect, it } from "vitest";
import { findPlaybackTitle } from "../findPlaybackTitle";

it("holds qualified guests and named versions separately", () => {
  const feat = "Turn Again (feat. Red Pencil)";
  for (const form of [
    "Turn Again (feat. Red Pencil) [Acoustic]",
    "Turn Again featuring Red Pencil — River Park Remix",
    "Turn Again (feat. Red Pencil) - Instrumental",
  ]) {
    expect(findPlaybackTitle(form, feat), form).toBe(-1);
  }
  expect(findPlaybackTitle("Turn Again – DJ Green Remix", "Turn Again")).toBe(-1);
  expect(findPlaybackTitle("Turn Again (Live) (Remix)", "Turn Again (Live)")).toBe(-1);
  expect(findPlaybackTitle("Turn Again – Radio Edit", "Turn Again – Radio Edit")).toBe(0);
});
it("won't promote the inside of a name, handle or URL to a song title", () => {
  for (const name of [
    "T-Pain",
    "T‑Pain",
    "a pain-killer",
    "a_pain_remedy",
    "@Pain",
    "@dj.pain",
    "pain@example.org",
    "https://artist.example/pain",
    "https://artist.example/?t=Pain",
    "www.pain.example",
    "T-Pain, also known as Pain",
    "X‐Pain",
  ]) {
    expect(findPlaybackTitle(name, "Pain"), name).toBe(-1);
  }
  for (const title of [
    "Pain by TK",
    "“Pain” written, sung and produced by TK.",
    "#pain on sale now",
    "Pain - TK at the venue",
    "Pain. Lyrics and notes",
  ]) {
    expect(findPlaybackTitle(title, "Pain"), title).toBeGreaterThanOrEqual(0);
  }
  expect(findPlaybackTitle("T-Pain by Day One", "T-Pain")).toBe(0);
  expect(findPlaybackTitle("AC/DC on the radio", "AC/DC")).toBe(0);
  expect(findPlaybackTitle("I posted #kill_em", "KILL EM")).toBe(9);
});
it("holds the possessive form of a compound artist name when a later nickname looks like a title", () => {
  expect(findPlaybackTitle("T-Pain’s story. Pain describes a session.", "Pain")).toBe(-1);
  expect(findPlaybackTitle("DJ-Mirror's story. Mirror is in town.", "Mirror")).toBe(-1);
  expect(
    findPlaybackTitle("The song Pain's chorus follows Pain by TK.", "Pain"),
  ).toBeGreaterThanOrEqual(0);
});
