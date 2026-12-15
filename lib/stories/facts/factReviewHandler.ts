import { NextResponse } from "next/server";
import { authenticateReviewer } from "./authenticateReviewer";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { validateFactReview } from "./validateFactReview";
import { readFactReviews } from "./readFactReviews";
import { recordFactReview } from "./recordFactReview";

const headers = {
  ...getCorsHeaders(),
  "Cache-Control": "private, no-store",
  Vary: "Authorization",
};
const errors = {
  403: "Not authorized",
  404: "Fact unavailable",
  409: "Refresh the review",
  503: "Reviews unavailable",
};
const failure = (status: keyof typeof errors) =>
  NextResponse.json({ status: "error", error: errors[status] }, { status, headers });

/** Keep proof packets, internal errors and reporter identities off the wire. */
export async function factReviewHandler(request: Request, artistId: string) {
  try {
    const auth = await authenticateReviewer(request);
    if (auth instanceof NextResponse) {
      auth.headers.set("Cache-Control", "private, no-store");
      return auth;
    }
    const input = await validateFactReview(request, artistId);
    if (input instanceof NextResponse) return input;
    const result =
      input.method === "GET"
        ? await readFactReviews(auth.userId, input.value)
        : await recordFactReview(auth.userId, input.value);
    return typeof result === "number"
      ? failure(result)
      : NextResponse.json({ status: "ok", ...result }, { headers });
  } catch {
    return failure(503);
  }
}
