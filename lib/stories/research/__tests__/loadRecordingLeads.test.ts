import { expect, it, vi } from "vitest";
import { loadRecordingLeads } from "../loadRecordingLeads";
import { r } from "./fixture";
it("keeps each documented role, preserves unresolved initials and withholds unsupported labels", async () => {
  const execute = vi
    .fn()
    .mockResolvedValue([
      { creditedAs: "Z", role: "producer", sourceUrl: "https://label.example/a", artistId: r },
      { creditedAs: "Z", role: "engineer", sourceUrl: "https://label.example/a" },
      { creditedAs: "Studio B", role: "writer", sourceUrl: "https://label.example/b" },
      { creditedAs: "Studio B", role: "writer", sourceUrl: "https://label.example/b" },
      { creditedAs: "Studio B", role: "writer", sourceUrl: "https://catalog.example/b" },
      { creditedAs: "Weak", role: "manager", sourceUrl: "https://label.example/b" },
      { creditedAs: "Weak", role: "primary", sourceUrl: "https://label.example/b" },
      { creditedAs: "Weak", role: "producer", sourceUrl: "https://localhost/f" },
      null,
    ]);
  expect(await loadRecordingLeads({ execute }, null)).toEqual([]);
  expect(execute).not.toHaveBeenCalled();
  expect(await loadRecordingLeads({ execute }, r)).toEqual([
    { creditedAs: "Z", role: "producer", sourceUrl: "https://label.example/a" },
    { creditedAs: "Z", role: "engineer", sourceUrl: "https://label.example/a" },
    { creditedAs: "Studio B", role: "writer", sourceUrl: "https://label.example/b" },
    { creditedAs: "Studio B", role: "writer", sourceUrl: "https://catalog.example/b" },
  ]);
});

it("retains exact role labels with private leads, including two different jobs in one category", async () => {
  const row = { creditedAs: "Z", role: "engineer", sourceUrl: "https://label.example/a" };
  const entries = ["Vocal Engineer", "Recording Engineer"].map(roleAsPrinted => ({
    ...row,
    roleAsPrinted,
  }));
  const execute = vi.fn().mockResolvedValue([...entries, { ...row, roleAsPrinted: "   " }]);
  expect(await loadRecordingLeads({ execute }, r)).toEqual(entries);
});
