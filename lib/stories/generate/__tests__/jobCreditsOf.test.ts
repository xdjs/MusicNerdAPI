import { expect, it } from "vitest";
import { jobCreditsOf } from "@/lib/stories/generate/jobCreditsOf";

const id = "10000000-0000-4000-8000-000000000002";

it("reads the other artists a job was queued with, and none from anything else", () => {
  expect(jobCreditsOf({ credits: [id] })).toEqual([id]);
  expect(jobCreditsOf({ phase: "check", credits: [id], drafts: [] })).toEqual([id]);
  expect(jobCreditsOf({})).toEqual([]);
  expect(jobCreditsOf({ credits: ["not-an-id"] })).toEqual([]);
  expect(jobCreditsOf({ credits: Array(6).fill(id) })).toEqual([]);
  expect(jobCreditsOf(null)).toEqual([]);
});
