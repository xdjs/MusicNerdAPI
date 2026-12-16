import { it, expect } from "vitest";
import { ownerActionConflict } from "../ownerActionConflict";

it("does not give the owner of a room, instrument or vehicle an unsupported action", () => {
  for (const [source, draft] of [
    [
      "A fan invested in Maia, helping her move out of her mother's home.",
      "Maia’s mother helped her move into a studio.",
    ],
    [
      "Maia cut the first take of Windows in her older sister’s garage.",
      "Maia's sister recorded the first take.",
    ],
    ["Kai produced Three at Jesse’s old home studio.", "Three was produced by Jesse."],
    ["Samir wrote the bridge using Zoë’s guitar.", "Zoë wrote the bridge for Samir."],
    ["A patron covered the rent on Armin's apartment.", "Armin paid the rent himself."],
    ["Marta made the demo on her mother’s tape recorder.", "The demo was made by her mother."],
  ])
    expect(ownerActionConflict(source, draft), draft).toBe(true);
});

it("allows statements about the location or object, and separately supported roles", () => {
  for (const [source, draft] of [
    [
      "Marta made the demo on her mother’s tape recorder.",
      "Marta used her mother's tape recorder for the demo.",
    ],
    [
      "A fan invested in Maia, helping her move out of her mother's home.",
      "The investment helped Maia leave her mother’s home.",
    ],
    ["They met in Éva’s garage. Éva then recorded their song.", "Éva recorded their song."],
    [
      "Her mother helped fund the session in her mother’s house.",
      "Her mother helped fund the session.",
    ],
    ["Jesse’s studio still owns the masters.", "Jesse's studio owns the masters."],
    ["Tia's dad wrote the music.", "Tia's dad wrote the music."],
    ["Turn Again is Renée’s second recording.", "Renée recorded Turn Again."],
    ["Samir played the guitar at a family friend's house.", "Samir played at a friend's house."],
    ["Tara’s father lent her a keyboard.", "Tara’s father lent her a keyboard."],
    ["The singer’s guitar was a gift from her manager.", "Her manager gave her a guitar."],
  ])
    expect(ownerActionConflict(source, draft), draft).toBe(false);
});
