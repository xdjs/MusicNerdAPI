import { beforeEach, expect, it, vi } from "vitest";
import { recheckCaptionsAlone } from "../recheckCaptionsAlone";

const check = vi.hoisted(() => vi.fn());
vi.mock("../checkStorySupport", () => ({ checkStorySupport: check }));
const input = (index: number, sourceNote?: string) => ({
  index,
  headline: "H" + index,
  text: "T",
  document: "D proof",
  ...(sourceNote ? { sourceNote } : {}),
});
const inputs = [input(0, "Caption"), input(1, "Caption"), input(2), input(3, "Caption")];
const no = (index: number) => ({ index, supported: false, excerpt: "" });
const yes = (index: number) => ({ index, supported: true, excerpt: "proof" });
beforeEach(() => check.mockReset());

it("checks each rejected or unanswered caption draft once more, alone", async () => {
  check.mockResolvedValueOnce([yes(0)]).mockResolvedValueOnce([no(0)]);
  const result = await recheckCaptionsAlone(inputs, [no(0), yes(1), no(2)]);
  expect(check.mock.calls).toEqual([
    [[{ ...inputs[0], index: 0 }], true, 8000],
    [[{ ...inputs[3], index: 0 }], true, 8000],
  ]);
  expect(result).toEqual([yes(0), yes(1), no(2), no(3)]);
});

it("keeps the first verdict when the second check fails or answers for another draft", async () => {
  check.mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce([yes(5)]);
  const first = [no(0), yes(1), no(2), no(3)];
  expect(await recheckCaptionsAlone(inputs, first)).toEqual(first);
});

it("makes no call when every caption draft passed", async () => {
  const first = [yes(0), yes(1), no(2), yes(3)];
  expect(await recheckCaptionsAlone(inputs, first)).toBe(first);
  expect(check).not.toHaveBeenCalled();
});

it("checks again a supported caption draft whose proof is not in the caption word for word", async () => {
  const stitched = { index: 0, supported: true, excerpt: "D... proof" };
  check.mockResolvedValueOnce([yes(0)]);
  expect(await recheckCaptionsAlone([inputs[0]], [stitched])).toEqual([yes(0)]);
  check.mockRejectedValueOnce(new Error("down"));
  expect(await recheckCaptionsAlone([inputs[0]], [stitched])).toEqual([stitched]);
});
