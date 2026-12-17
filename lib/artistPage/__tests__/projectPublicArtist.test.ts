import { expect, it } from "vitest";
import { projectPublicArtist } from "@/lib/artistPage/projectPublicArtist";

it("keeps only the public fields and the bio it is given", () => {
  const row = { id: "a1", name: "Artist", bio: "draft", notes: "x", wallets: ["0x"], addedBy: "u" };
  const result = projectPublicArtist(row as never, "Public");
  expect(result).toMatchObject({ id: "a1", name: "Artist", bio: "Public" });
  expect(Object.keys(result).sort()).toEqual(
    [
      "id",
      "name",
      "bio",
      "spotify",
      "deezer",
      "customImage",
      "headerImagePosition",
      "linkOrder",
      "createdAt",
    ].sort(),
  );
});
