import { expect, it } from "vitest";
import { otherArtistProfile } from "../otherArtistProfile";

it.each([
  ["Jones", "Alice Jones: Studio", "https://mag.example/alice-jones-studio"],
  ["Jones", "Alice Jones | Life", "https://alicejones.example/life"],
  ["Jones", "Profile — Alice Jones", "https://mag.example/Alice_Jones"],
  ["Jones", "Alice Jones interview", "https://mag.example/Alice%20Jones"],
  ["João", "Ana Joa\u0303o: Songbook", "https://mag.example/ana-jo%C3%A3o"],
])("recognizes a longer profile subject for %s in %s", (artist, title, url) => {
  expect(otherArtistProfile(artist, title, url)).toBe(true);
});

it.each([
  ["Jones", "Alice Jones: Studio", "https://mag.example/profile?guest=alice-jones"],
  ["Jones", "Alice Jones: Studio", "https://mag.example/notalice-jonesy"],
  ["Jones", "Alice Jones: Studio", "https://mag.example/Alice-Jones%"],
  ["Jones", "Alice Jones: Studio", "bad url"],
  ["Alice Jones", "Alice Jones: Studio", "https://mag.example/alice-jones"],
  ["Jones", "Meet Jones: Studio", "https://mag.example/meet-jones"],
  ["Nova", "DJ Nova | Festival program", "https://mag.example/dj-nova"],
  ["Low", "MC Low: In the studio", "https://mag.example/mc-low"],
  ["Prince", "Inside Prince’s World", "https://mag.example/inside-prince"],
  ["Prince", "Prince Rogers Nelson: A profile", "https://mag.example/prince-rogers-nelson"],
  ["Sade", "Singer Sade: Interview", "https://mag.example/singer-sade"],
  ["Low", "Low and Alice Low", "https://mag.example/alice-low"],
  ["Jones", "Jones meets Alice Jones", "https://mag.example/alice-jones"],
])("keeps %s in scope for %s without a corroborated longer subject", (artist, title, url) => {
  expect(otherArtistProfile(artist, title, url)).toBe(false);
});
