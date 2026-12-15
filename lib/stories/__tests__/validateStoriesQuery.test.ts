import { NextResponse } from "next/server";
import { expect, it } from "vitest";
import { validateStoriesQuery } from "../validateStoriesQuery";

const parse = (query: string) => validateStoriesQuery(new URLSearchParams(query));

it("trims optional titles, accepting only an explicit request for grouping", () => {
  const target = { track: "Song", album: null };
  expect(parse("track=+Song+&album=&groupBy=scope")).toEqual({ target, grouped: true });
  expect(parse("track=Song&track=ignored&other=x")).toEqual({ target, grouped: false });
});

it.each([
  "groupBy=scope&album=a&album=b",
  "groupBy=scope&other=1",
  "groupBy=scope&track=%00",
  "groupBy=",
  "track=%00",
  "album=" + "x".repeat(201),
])("rejects invalid input before lookup (%#)", async query => {
  const result = parse(query);
  expect(result).toBeInstanceOf(NextResponse);
  if (result instanceof NextResponse) {
    expect(result.status).toBe(400);
    expect(result.headers.get("Cache-Control")).toBe("no-store");
    expect(result.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await result.json()).toMatchObject({ status: "error", error: expect.any(String) });
  }
});
