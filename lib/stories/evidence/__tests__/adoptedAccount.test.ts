import { expect, it } from "vitest";
import { adoptedAccount } from "../adoptedAccount";
it("does not turn the narrator into a participant", () => {
  for (const copy of [
    "For the chorus of Turn Again, we recorded the rain on the tin roof.",
    "I wrote Turn Again on the bus.",
    "Our studio was a church.",
    "We’d played the tape for years.",
    "They sang the chorus before we added bass.",
  ])
    expect(adoptedAccount(copy, "Turn Again"), copy).toBe(true);
});
it("preserves named accounts, titles and neutral descriptions", () => {
  for (const [copy, title] of [
    ["Mina said, “I recorded this on a bus.”", "Turn Again"],
    ["“We made it at home,” Mara said.", "Demo"],
    ["River West recorded “I Wrote This”.", "I Wrote This"],
    ["For the chorus of Turn Again, rain hit a tin roof.", "Turn Again"],
    ["We Are Scientists wrote the music.", "Letters"],
    ["We Recorded It Live", "We Recorded It Live"],
    ["I’ll Stay has two writers.", "I'll Stay"],
    ["The coda closes Part I.", "Turn Again"],
  ])
    expect(adoptedAccount(copy, title), copy).toBe(false);
});

it("requires a visible speaker for a quoted first-person action", () => {
  expect(adoptedAccount("“I wrote the bridge.”", "I")).toBe(true);
  expect(adoptedAccount("“We made the demo.”", "Set")).toBe(true);
  expect(adoptedAccount("MAËL: We made the demo.", null, "MAËL: We made the demo.")).toBe(false);
  expect(adoptedAccount("MAËL: We made the demo.", null, "We made the demo.")).toBe(true);
});
