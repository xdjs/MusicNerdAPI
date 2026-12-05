import { NextResponse } from "next/server";
import { describe, it, expect } from "vitest";
import { validateSourcePublicationBody } from "@/lib/vaultSources/validateSourcePublicationBody";

const revision = "2026-10-28T18:02:11.512Z";

describe("validateSourcePublicationBody", () => {
  it.each(["inherit", "public", "private"])("accepts %s with a revision", publication => {
    expect(validateSourcePublicationBody({ publication, expectedUpdatedAt: revision })).toEqual({
      publication,
      expectedUpdatedAt: revision,
    });
  });

  it("accepts the editor view's Postgres revision text as it was read", () => {
    const pgRevision = "2026-10-28 15:10:02.412345+00";
    expect(
      validateSourcePublicationBody({ publication: "private", expectedUpdatedAt: pgRevision }),
    ).toEqual({ publication: "private", expectedUpdatedAt: pgRevision });
  });

  it("accepts a source that has never been updated", () => {
    expect(
      validateSourcePublicationBody({ publication: "public", expectedUpdatedAt: null }),
    ).toEqual({ publication: "public", expectedUpdatedAt: null });
  });

  it.each([
    null,
    {},
    { publication: "public" },
    { expectedUpdatedAt: revision },
    { publication: "everyone", expectedUpdatedAt: revision },
    { publication: "public", expectedUpdatedAt: "yesterday" },
    { publication: "public", expectedUpdatedAt: "2".repeat(65) },
    { publication: "public", expectedUpdatedAt: revision, sourceId: "s1" },
  ])("is a 400 for %j", async body => {
    const res = validateSourcePublicationBody(body);
    expect(res).toBeInstanceOf(NextResponse);
    expect((res as NextResponse).status).toBe(400);
    expect(await (res as NextResponse).json()).toEqual({
      status: "error",
      error: "Send publication and expectedUpdatedAt",
    });
  });
});
