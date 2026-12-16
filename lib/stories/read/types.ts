import type { Story } from "../types";
import type { TransactionDb } from "@/lib/ownership/types";
export type Reader = Pick<TransactionDb, "execute">;
export type ReadCard = {
  card: Story;
  level?: import("../types").StoryLevel;
  createdAt: string;
  recordingId: string | null;
  releaseId: string | null;
  format: "compact" | "standard";
};
