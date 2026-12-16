import { a } from "./fixture";

const link = { artistId: a, handle: "@DayOne", accountId: "9876543210" };
const entry = {
  id: "3409090807070001234",
  shortCode: "abc_1234",
  url: "https://www.instagram.com/p/abc_1234/",
  ownerUsername: "dayone",
  ownerId: link.accountId,
  caption: "We played Turn Again in a tiny room. Last show at Half Steps.",
  timestamp: "2026-01-03T12:34:56.000Z",
  locationId: 654,
  locationName: "Half Steps",
  isPinned: true,
  taggedUsers: [{ username: "clothing" }],
  musicInfo: { artist_name: "uploader" },
  latitude: 10,
  raw: { _musicnerdTranscript: { text: "do not attribute" } },
};
const profile = { username: "DayOne", id: link.accountId, private: false, latestPosts: [entry] };
const now = new Date("2026-12-01T12:00:00Z");

export { link, entry, profile, now };
