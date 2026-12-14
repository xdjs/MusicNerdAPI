import { NextResponse } from "next/server";
import { getBearerToken } from "@/lib/auth/getBearerToken";
import { getUserByPrivyId } from "@/lib/auth/getUserByPrivyId";
import { verifyPrivyAccessToken } from "@/lib/auth/verifyPrivyAccessToken";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

/** Human review needs a Privy session. General partner credentials may also
 * identify a user, but must not delegate that person's review authority. */
export async function authenticateReviewer(request: Request) {
  const token = getBearerToken(request);
  const subject = token && (await verifyPrivyAccessToken(token));
  const account = subject && (await getUserByPrivyId(subject));
  if (account) return { userId: account.id };
  return NextResponse.json(
    { status: "error", error: "Not signed in" },
    { status: 401, headers: getCorsHeaders() },
  );
}
