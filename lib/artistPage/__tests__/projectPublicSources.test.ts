import { expect, it } from "vitest";
import { projectPublicSources } from "@/lib/artistPage/projectPublicSources";

const source = (id: string, fields: object) =>
  ({
    id,
    status: "approved",
    publication: "inherit",
    title: "Title",
    snippet: "Snippet",
    extractedText: "SAVED TEXT",
    ...fields,
  }) as never;

it("shows a public source in full, without its saved text", () => {
  const [result] = projectPublicSources(
    [source("s1", { url: "https://example.com/interview", type: "interview" })],
    new Set(["s1"]),
  );
  expect(result).toMatchObject({ title: "Title", snippet: "Snippet", extractedText: null });
});

it("keeps only the link of a music profile that isn't public", () => {
  const url = "https://open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb";
  const [result] = projectPublicSources([source("s1", { url, type: "music" })], new Set());
  expect(result).toMatchObject({ url, title: "open.spotify.com", snippet: null });
  expect(result.extractedText).toBeNull();
});

it("drops private sources, uploads and unpublished articles", () => {
  const url = "https://open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb";
  const sources = [
    source("private", { url, type: "music", publication: "private" }),
    source("upload", { url, type: "music", filePath: "a1/file.pdf" }),
    source("article", { url: "https://example.com/interview", type: "interview" }),
  ];
  expect(projectPublicSources(sources, new Set())).toEqual([]);
});
