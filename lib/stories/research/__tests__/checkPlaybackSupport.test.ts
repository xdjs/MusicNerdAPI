import { beforeEach, expect, it, vi } from "vitest";
import { checkPlaybackSupport } from "../checkPlaybackSupport";
import { post } from "./fixture";

const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: generate }));
beforeEach(() => generate.mockReset());
const input = {
  index: 0,
  kind: "track" as const,
  artist: "Red Pencil",
  subject: "Turn Again",
  attribution: post.attribution,
  headline: "Rain",
  text: "The chorus was recorded outside in the rain.",
  document: post.document,
};
const one = { index: 0, supported: true, excerpt: post.document };
it("supplies subject and source kind, without teaching an example verdict or retrying inside a reservation", async () => {
  generate.mockResolvedValueOnce({ output: { checks: [one] } });
  expect(await checkPlaybackSupport([input])).toEqual([one]);
  const config = generate.mock.calls[0][0];
  expect(JSON.parse(config.prompt)).toEqual([input]);
  expect(config.instructions).not.toMatch(/"supported"\s*:\s*(true|false)/);
  expect(config.instructions).toContain("shared_caption");
  expect(config.instructions).not.toContain(input.artist);
  expect(config.maxRetries).toBe(0);
});
it("distinguishes a failed batch from no support and limits spending", async () => {
  expect(await checkPlaybackSupport([])).toEqual([]);
  await expect(checkPlaybackSupport(Array(9).fill(input))).rejects.toThrow();
  expect(generate).not.toHaveBeenCalled();
  generate.mockResolvedValueOnce({ output: null }).mockRejectedValueOnce(new Error("timeout"));
  await expect(checkPlaybackSupport([input])).rejects.toThrow();
  await expect(checkPlaybackSupport([input])).rejects.toThrow("timeout");
});
