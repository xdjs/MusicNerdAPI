import { it, expect } from "vitest";
import { attributesSpeech } from "../attributesSpeech";
it("permits verified titles in captions with closing punctuation but not a quote or invented voice", () => {
  for (const s of [
    "They kept the bridge of “Turn Again.”",
    'On "Turn Again", a toy drum enters.',
    "On ‘Turn Again’, a toy drum enters.",
    "“Turn Again” and “Turn Again”",
  ]) {
    expect(attributesSpeech(s, "Turn Again"), s).toBe(false);
  }
  for (const s of [
    "“Turn Again” was a 'total mess' at first.",
    "It was “a good time”.",
    "“Turn Again” was “a good time”.",
    "“Turn Again” was “great",
    "They said “Turn Again”.",
    "An artist says it was a first.",
    "‘Our biggest hit’",
    "The artist recalls writing it.",
  ])
    expect(attributesSpeech(s, "Turn Again"), s).toBe(true);
  expect(attributesSpeech("“Turn Again”", null)).toBe(true);
  expect(attributesSpeech("Day One's first take was the one they used.", null)).toBe(false);
  expect(attributesSpeech("“She Said” was the opener.", "She Said")).toBe(false);
});
