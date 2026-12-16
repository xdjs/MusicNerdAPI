import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { assignUserName } from "@/lib/users/assignUserName";
import { findMeUser } from "@/lib/users/findMeUser";

/**
 * GET /api/user/me: the caller's own user row and role flags, from a Privy
 * access token or an API key (`findMeUser`). A first token call for a new Privy account creates the user, and an
 * account without a usable name gets a generated one, as MusicNerdWeb's
 * sign-in did.
 *
 * @param request - The request, with a Privy bearer token or an `x-api-key`.
 * @returns 200 with the row and `status: "ok"`, or 401 or 500.
 */
export async function getMeHandler(request: Request) {
  const headers = getCorsHeaders();
  try {
    const me = await findMeUser(request);
    if (!me)
      return NextResponse.json(
        { status: "error", error: "Not signed in" },
        { status: 401, headers },
      );
    const user = await assignUserName(me);
    return NextResponse.json({ status: "ok", ...user }, { headers });
  } catch (error) {
    console.error("[API] get me error", error);
    return NextResponse.json(
      { status: "error", error: "Internal server error" },
      { status: 500, headers },
    );
  }
}
