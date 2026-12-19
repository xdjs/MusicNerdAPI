import { beforeEach, expect, it, vi } from "vitest";
import { artistPassages } from "../artistPassages";
import { pickFirstLeads } from "../pickFirstLeads";

const call = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: call }));
const pages = artistPassages(
  "Low",
  Array.from({ length: 5 }, (_, i) => ({
    title: "Low",
    url: "https://example.org/" + i,
    image: null,
    text: "Low recorded a radio session in the hallway next to a rehearsal room. Room " + i,
  })),
);
beforeEach(() => call.mockReset());

it("returns the passages the model names, in its order, and sends no links", async () => {
  call.mockResolvedValueOnce({ output: { ids: [2, 1] } });
  expect(await pickFirstLeads("Low", pages)).toEqual([pages[1], pages[0]]);
  expect(call.mock.calls[0][0].prompt).not.toContain("https://");
});

it("keeps at most three, once each, and drops unknown IDs", async () => {
  call.mockResolvedValueOnce({ output: { ids: [3, 3, 999, 1, 4, 5] } });
  expect(await pickFirstLeads("Low", pages)).toEqual([pages[2], pages[0], pages[3]]);
});

it("returns nothing for no pick or no passages", async () => {
  call.mockResolvedValueOnce({ output: { ids: [] } });
  expect(await pickFirstLeads("Low", pages)).toEqual([]);
  call.mockReset();
  expect(await pickFirstLeads("Low", [])).toEqual([]);
  expect(call).not.toHaveBeenCalled();
});
