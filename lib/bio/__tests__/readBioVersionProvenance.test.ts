import { describe, it, expect, vi } from "vitest";
import { readBioVersionProvenance } from "@/lib/bio/readBioVersionProvenance";

describe("readBioVersionProvenance", () => {
  it("returns the saved version's private lineage", async () => {
    const tx = { execute: vi.fn(async () => [{ provenance: { kind: "lore" } }]) };
    expect(await readBioVersionProvenance(tx as never, "v1")).toEqual({ kind: "lore" });
    expect(tx.execute).toHaveBeenCalledTimes(1);
  });

  it("returns null when the version has no lineage", async () => {
    const tx = { execute: vi.fn(async () => []) };
    expect(await readBioVersionProvenance(tx as never, "v1")).toBeNull();
  });
});
