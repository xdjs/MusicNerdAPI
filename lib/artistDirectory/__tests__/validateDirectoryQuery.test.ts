import { NextResponse } from "next/server";
import { expect, it } from "vitest";
import { validateDirectoryQuery } from "@/lib/artistDirectory/validateDirectoryQuery";

const run = (query: string) => validateDirectoryQuery(new URLSearchParams(query));

it("defaults to the first 1000 artists and reads numbers", () => {
  expect(run("")).toEqual({ limit: 1000, offset: 0 });
  expect(run("limit=20000&offset=40000")).toEqual({ limit: 20000, offset: 40000 });
});

it.each(["limit=0", "limit=20001", "limit=abc", "limit=1.5"])("rejects %s", async query => {
  const response = run(query) as NextResponse;
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    status: "error",
    error: "limit must be from 1 to 20000",
  });
});

it("rejects a negative offset", async () => {
  expect(await (run("offset=-1") as NextResponse).json()).toMatchObject({
    error: "offset must be 0 or more",
  });
});
