import { expect, it, vi } from "vitest";
import { isGeneratingStories } from "../isGeneratingStories";
import { renderSql } from "@/lib/db/__tests__/renderSql";
it("checks artist-wide activity across recording contexts", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce([{ id: "one" }])
    .mockResolvedValueOnce([]);
  expect(await isGeneratingStories({ execute }, "a")).toBe(true);
  expect(await isGeneratingStories({ execute }, "a")).toBe(false);
  const query = renderSql(execute.mock.calls[0][0]);
  expect(query.text).toContain("status in ('pending', 'running')");
  expect(query.params).toContain("stories_generate");
});
