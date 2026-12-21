import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { storyTargetInput } from "@/lib/mcp/storyTargetInput";
import { toolError } from "@/lib/mcp/toolError";
import { toolText } from "@/lib/mcp/toolText";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";
import { storyTargetSchema } from "@/lib/stories/storyTargetSchema";
import { storyResearchLimitReached } from "@/lib/stories/storyResearchLimitReached";

/**
 * Registers `generate_stories`: queues new stories for an artist's list, for
 * anyone signed in, like `POST /api/artist/{id}/stories`. The caller is logged.
 *
 * @param server - The server to register on.
 * @param userId - The user the connection belongs to.
 * @returns The registered tool.
 */
export function registerGenerateStoriesTool(server: McpServer, userId: string) {
  return server.registerTool(
    "generate_stories",
    {
      title: "Generate Stories",
      description:
        "Add new stories to an artist's list. They are added when the job finishes and earlier stories are kept; read them, newest first, with get_stories. Pass `track` and/or `album` for stories about that track or album.",
      inputSchema: {
        artistId: z.string().uuid().describe("The UUID of the artist in MusicNerd"),
        ...storyTargetInput,
      },
    },
    async ({ artistId, track, album }) => {
      try {
        if (!(await getArtistById(artistId))) return toolError("Artist not found", "NOT_FOUND");
        // The same daily allowance as `POST /api/artist/{id}/stories`.
        if (await storyResearchLimitReached())
          return toolError("Story research has reached today's limit", "RATE_LIMITED");
        const job = await queueStoriesGenerate(artistId, storyTargetSchema.parse({ track, album }));
        console.info("[MCP] generate_stories", { artistId, userId, ...job });
        return toolText(job);
      } catch (error) {
        console.error("[MCP] generate_stories error:", error);
        return toolError("Failed to queue stories", "INTERNAL_ERROR");
      }
    },
  );
}
