import { expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { authenticateReviewer } from "../authenticateReviewer";

const { session, lookup } = vi.hoisted(() => ({ session: vi.fn(), lookup: vi.fn() }));
vi.mock("@/lib/auth/verifyPrivyAccessToken", () => ({ verifyPrivyAccessToken: session }));
vi.mock("@/lib/auth/getUserByPrivyId", () => ({ getUserByPrivyId: lookup }));

it("requires a verified session even when a general server credential has an owner", async () => {
  const request = (token = "") =>
    new Request("https://music.example/api/artist/fixture/stories/reviews", {
      headers: token ? { Authorization: "Bearer " + token } : {},
    });
  session.mockImplementation(async token => (token === "session" ? "signed-in" : null));
  for (const token of ["", "service", "expired"]) {
    const response = await authenticateReviewer(request(token));
    expect(response).toBeInstanceOf(NextResponse);
    expect(response).toMatchObject({ status: 401 });
  }
  expect(lookup).not.toHaveBeenCalled();
  expect(await authenticateReviewer(request("session"))).toMatchObject({ status: 401 });
  lookup.mockResolvedValue({ id: "reviewer" });
  expect(await authenticateReviewer(request("session"))).toEqual({ userId: "reviewer" });
  expect(lookup).toHaveBeenCalledWith("signed-in");
});
