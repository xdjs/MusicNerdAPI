import { expect, it } from "vitest";
import { projectPublicLink } from "@/lib/artistPage/projectPublicLink";

it("drops the urlmap's internal columns", () => {
  const shown = {
    siteName: "instagram",
    artistUrl: "https://www.instagram.com/artist",
    cardPlatformName: "Instagram",
    siteImage: "/siteIcons/instagram_icon.svg",
    isMonetized: false,
    platformTypeList: ["social"],
  };
  expect(projectPublicLink({ ...shown, id: "x", regex: "^ig", order: 1 } as never)).toEqual(shown);
});
