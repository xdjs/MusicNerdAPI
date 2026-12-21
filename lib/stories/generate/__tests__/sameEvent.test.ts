import { expect, it } from "vitest";
import { sameEvent } from "../sameEvent";

it("knows one event told twice in other words", () => {
  expect(
    sameEvent(
      "A Jamaican man told 10cc’s Graham Gouldman he didn’t like cricket, then said he loved it",
      "A Jamaican man told 10cc’s Graham Gouldman he loved cricket, not just liked it",
    ),
  ).toBe(true);
  expect(
    sameEvent(
      "Jonathan King said he dreamed of 10cc on the Hammersmith Odeon marquee",
      "Jonathan King said he saw 10cc on a Hammersmith Odeon hoarding in a dream",
    ),
  ).toBe(true);
});

it("keeps different stories about one artist or one song apart", () => {
  expect(
    sameEvent(
      "10cc’s Eric Stewart wrote ‘I’m Not in Love’ after his wife asked why he didn’t say he loved her more often",
      "10cc erased the bossa nova version of ‘I’m Not in Love’",
    ),
  ).toBe(false);
  expect(
    sameEvent(
      "112 added McDonald’s worker Aldon Lagon for his deep bass voice",
      "112 won a rap Grammy for featuring on ‘I’ll Be Missing You’",
    ),
  ).toBe(false);
  expect(
    sameEvent(
      "10cc’s Kev and Lol hated Eric’s early version of The Things We Do for Love",
      "10cc’s Eric Stewart wanted to write ‘The Things We Do for Love’ about suicide",
    ),
  ).toBe(false);
  // Too little to compare is never called the same.
  expect(sameEvent("Kygo", "Kygo")).toBe(false);
});
