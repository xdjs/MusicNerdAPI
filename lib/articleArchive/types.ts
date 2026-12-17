import type { fetchArticle } from "./fetchArticle";
import type { fetchPublicBytes } from "./fetchPublicBytes";
import { z } from "zod";

export const topicSchema = z.object({
  kind: z.enum(["track", "album"]),
  name: z.string().min(1).max(300),
});
export const articleClaimSchema = z.object({
  id: z.uuid(),
  artistId: z.uuid(),
  url: z.string(),
  lease: z.uuid(),
  requested: z.array(topicSchema),
});
export type Topic = z.infer<typeof topicSchema>;
export type ArticleClaim = z.infer<typeof articleClaimSchema>;
type Complete = Extract<Awaited<ReturnType<typeof fetchArticle>>, { status: "ready" }>;
export type Article = Omit<Complete, "legacyDigest"> & { legacyDigest?: string };
export type Photo = Article["images"][number];
type Failure = Exclude<Awaited<ReturnType<typeof fetchPublicBytes>>["status"], "ready">;
export type ArchivedImage = Photo & { finalUrl: string | null } & (
    { status: Failure } | { status: "saved"; digest: string; mime: string; content: Buffer }
  );
export type Proof = { subjects: Topic[] } & (
  | { proof: "vault"; vaultId: string; vaultHash: string }
  | { proof: "catalog"; vaultId: null; vaultHash: null }
);
export type Unavailable = Failure | "empty" | "unresolved";
