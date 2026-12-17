import { expect, it } from "vitest";
import { storyDiagnostics } from "@/lib/stories/generate/storyDiagnostics";
import { storiesJobStateSchema } from "@/lib/stories/generate/schemas";

const draft = {
  kind: "artist" as const,
  headline: "secret",
  text: "private",
  recommendedArtist: null,
  citIndex: 2,
};
const checkpoint = {
  phase: "check",
  research: { artistName: "Artist", lore: "", citations: [] },
  drafts: [draft],
};
it("limits repeated drops, counts overflow and stores only the positional reference and reason", () => {
  const drafts = Array.from({ length: 35 }, () => ({ ...draft }));
  const audit = storyDiagnostics(drafts);
  drafts.forEach(d => audit.reject(d, "missing_citation"));
  expect(audit.report.rejections).toHaveLength(32);
  expect(audit.report.omitted).toBe(3);
  expect(audit.report.rejections[0]).toEqual({
    kind: "artist",
    draftIndex: 0,
    citIndex: 2,
    reason: "missing_citation",
  });
  expect(JSON.stringify(audit.report)).not.toMatch(/secret|private/);
});

it("resumes pre-diagnostics and corrupted diagnostics without another writer call", () => {
  for (const storyDiagnostics of [
    undefined,
    { rejections: [{ reason: "untrusted" }], omitted: 0 },
  ]) {
    const parsed = storiesJobStateSchema.safeParse({ ...checkpoint, storyDiagnostics });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.storyDiagnostics).toBeUndefined();
  }
});

it("preserves original writer indices across a retry and never mutates saved reasons", () => {
  const d = { ...draft, draftIndex: 7 };
  const checkpoint = storyDiagnostics([d]);
  const retry = storyDiagnostics([d], checkpoint.report);
  retry.reject(d, "unsupported");
  expect(retry.report.rejections[0].draftIndex).toBe(7);
  expect(checkpoint.report.rejections).toEqual([]);
});

it("strips unexpected free text from saved diagnostic fields before reuse", () => {
  const item = { draftIndex: 1, citIndex: 3, kind: "artist", reason: "unsupported" };
  const report = {
    rejections: [{ ...item, url: "https://private.example" }],
    omitted: 0,
    draft: "private",
  };
  const state = storiesJobStateSchema.safeParse({ ...checkpoint, storyDiagnostics: report });
  expect(state.data?.storyDiagnostics).toEqual({ rejections: [item], omitted: 0 });
});
