import { NextResponse } from "next/server";
import { z } from "zod";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const bodySchema = z.strictObject({
  publication: z.enum(["inherit", "public", "private"]),
  // As the editor view returns it: Postgres text (`2026-10-28 15:10:02.412345+00`) or ISO.
  expectedUpdatedAt: z
    .string()
    .max(64)
    .refine(value => Number.isFinite(Date.parse(value)))
    .nullable(),
});

/** An admin's publication decision on one source revision. */
export type SourcePublicationBody = z.infer<typeof bodySchema>;

/**
 * Validates a publication decision: the value, and the source revision it was
 * made on (`null` for a source never updated).
 *
 * @param body - The parsed JSON body, or null when it wasn't JSON.
 * @returns The decision, or a 400.
 */
export function validateSourcePublicationBody(body: unknown): SourcePublicationBody | NextResponse {
  const parsed = bodySchema.safeParse(body);
  if (parsed.success) return parsed.data;
  return NextResponse.json(
    { status: "error", error: "Send publication and expectedUpdatedAt" },
    { status: 400, headers: getCorsHeaders() },
  );
}
