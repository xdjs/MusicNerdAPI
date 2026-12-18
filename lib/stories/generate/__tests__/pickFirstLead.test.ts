import { beforeEach, expect, it, vi } from "vitest";
import { artistPassages } from "../artistPassages";
import { pickFirstLead } from "../pickFirstLead";

const call = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: call }));
const pages = artistPassages(
  "Low",
  Array.from({ length: 3 }, (_, i) => ({
    title: "Low",
    url: "https://example.org/" + i,
    image: null,
    text: "Low recorded a radio session in the hallway next to a rehearsal room. Room " + i,
  })),
);
beforeEach(() => call.mockReset());

it("returns the one passage the model names, by ID, and sends no links", async () => {
  call.mockResolvedValueOnce({ output: { id: 2 } });
  expect(await pickFirstLead("Low", pages)).toBe(pages[1]);
  expect(call.mock.calls[0][0].prompt).not.toContain("https://");
});

it("returns nothing for an unknown ID, a null pick or no passages", async () => {
  call.mockResolvedValueOnce({ output: { id: 999 } });
  expect(await pickFirstLead("Low", pages)).toBeUndefined();
  call.mockResolvedValueOnce({ output: { id: null } });
  expect(await pickFirstLead("Low", pages)).toBeUndefined();
  call.mockReset();
  expect(await pickFirstLead("Low", [])).toBeUndefined();
  expect(call).not.toHaveBeenCalled();
});
