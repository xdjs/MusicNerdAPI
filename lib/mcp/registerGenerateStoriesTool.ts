import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { toolError } from "@/lib/mcp/toolError";
import { toolText } from "@/lib/mcp/toolText";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";

/**
 * Registers `generate_stories`: queues a new set of an artist's stories, for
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
        "Queue a new set of an artist's stories. The new set is added when the job finishes and earlier stories are kept; read them, newest first, with get_artist_stories.",
      inputSchema: { artistId: z.string().uuid().describe("The UUID of the artist in MusicNerd") },
    },
    async ({ artistId }) => {
      try {
        if (!(await getArtistById(artistId))) return toolError("Artist not found", "NOT_FOUND");
        const job = await queueStoriesGenerate(artistId);
        console.info("[MCP] generate_stories", { artistId, userId, ...job });
        return toolText(job);
      } catch (error) {
        console.error("[MCP] generate_stories error:", error);
        return toolError("Failed to queue stories", "INTERNAL_ERROR");
      }
    },
  );
}
