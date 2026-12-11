import { describe, expect, it, vi } from "vitest";

const add = vi.hoisted(() => vi.fn(async (r: { name: string }) => ({ id: `id-${r.name}` })));
vi.mock("@/lib/artistSearch/addExternalArtist", () => ({ addExternalArtist: add }));
const { withArtistIds } = await import("@/lib/artistSearch/withArtistIds");

describe("withArtistIds", () => {
  it("replaces each external result with its added artist and keeps local ones", async () => {
    const local = { id: "l1", isExternalOnly: false };
    const external = { id: null, name: "B", isExternalOnly: true };
    expect(await withArtistIds([local, external] as never)).toEqual([local, { id: "id-B" }]);
    expect(add).toHaveBeenCalledTimes(1);
  });
});
