import { NextResponse } from "next/server";
import { expect, it } from "vitest";
import { validateStoriesQuery } from "../validateStoriesQuery";

const parse = (query: string) => validateStoriesQuery(new URLSearchParams(query));

it("trims optional titles, ignoring unrelated fields and retired switches", () => {
  const target = { track: "Song", album: null };
  expect(parse("track=+Song+&album=&groupBy=scope")).toEqual({ target });
  expect(parse("track=Song&track=ignored&other=x")).toEqual({ target });
});

it.each(["track=%00", "album=" + "x".repeat(201)])(
  "rejects invalid input before lookup (%#)",
  async query => {
    const result = parse(query);
    expect(result).toBeInstanceOf(NextResponse);
    if (result instanceof NextResponse) {
      expect(result.status).toBe(400);
      expect(result.headers.get("Cache-Control")).toBe("no-store");
      expect(result.headers.get("Access-Control-Allow-Origin")).toBe("*");
      expect(await result.json()).toMatchObject({ status: "error", error: expect.any(String) });
    }
  },
);
