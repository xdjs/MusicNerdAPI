import { expect, it } from "vitest";
import { NextResponse } from "next/server";
import { validateStoriesRequestQuery } from "@/lib/stories/validateStoriesRequestQuery";

const parse = (query: string) => validateStoriesRequestQuery(new URLSearchParams(query));

it("reads the titles alone as the stories read does", () => {
  expect(parse("track=Song&album=Record&other=1")).toEqual({
    target: { track: "Song", album: "Record" },
    then: null,
    isrc: null,
    song: null,
  });
});

it("reads a song-then-artist poll with its recording", () => {
  expect(parse("track=Song&isrc=USABC2600001&then=artist")).toMatchObject({
    then: "artist",
    isrc: "USABC2600001",
  });
  expect(parse("track=Song&song=4uLU6hMCjMI75M1A2tKUQC&then=artist")).toMatchObject({
    song: "4uLU6hMCjMI75M1A2tKUQC",
  });
});

it.each(["then=artist", "track=Song&then=album", "track=Song&isrc=x", `track=${"x".repeat(201)}`])(
  "400s on %s",
  async query => {
    const res = parse(query);
    expect(res).toBeInstanceOf(NextResponse);
    expect((res as NextResponse).status).toBe(400);
  },
);
