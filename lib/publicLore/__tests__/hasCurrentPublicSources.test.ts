import { expect, it } from "vitest";
import { vaultSourceRevision } from "@/lib/lore/vaultSourceRevision";
import { hasCurrentPublicSources } from "@/lib/publicLore/hasCurrentPublicSources";

const evidence = { id: "s1", url: "https://example.com/a", extractedText: "Text" };
const vault = { kind: "vault", url: evidence.url, revision: vaultSourceRevision(evidence) };

it("accepts current vault evidence and interview answers", () => {
  expect(hasCurrentPublicSources([vault, { kind: "interview", url: null }], [evidence])).toBe(true);
});

it.each([
  ["no sources", []],
  ["not a list", null],
  ["an unknown kind", [{ kind: "note", url: null }]],
  ["a missing url", [{ kind: "interview" }]],
  ["a secret in the url", [{ kind: "social", url: "https://example.com/?token=1" }]],
  ["no revision", [{ kind: "vault", url: evidence.url }]],
  ["a changed source", [{ ...vault, revision: "old" }]],
])("rejects %s", (_name, sources) => {
  expect(hasCurrentPublicSources(sources, [evidence])).toBe(false);
});

it("rejects a cited source that is gone or private", () => {
  expect(hasCurrentPublicSources([vault], [])).toBe(false);
});
