import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { canEditArtist } from "@/lib/auth/canEditArtist";
import { toolError } from "@/lib/mcp/toolError";
import { toolText } from "@/lib/mcp/toolText";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";

/**
 * Registers `regenerate_stories`: queues a new set of an artist's stories, for
 * the artist's approved claimant or an admin, like `POST /api/artist/{id}/stories`.
 *
 * @param server - The server to register on.
 * @param userId - The user the connection belongs to.
 * @returns The registered tool.
 */
export function registerRegenerateStoriesTool(server: McpServer, userId: string) {
  return server.registerTool(
    "regenerate_stories",
    {
      title: "Regenerate Stories",
      description:
        "Queue a new set of an artist's stories. Only the artist's approved claimant or an admin. The new set replaces the old one when the job finishes; read it with GET /api/artist/{id}/stories.",
      inputSchema: { artistId: z.string().uuid().describe("The UUID of the artist in MusicNerd") },
    },
    async ({ artistId }) => {
      try {
        if (!(await canEditArtist(userId, artistId)))
          return toolError("Only the artist's claimant or an admin can do that", "FORBIDDEN");
        if (!(await getArtistById(artistId))) return toolError("Artist not found", "NOT_FOUND");
        return toolText(await queueStoriesGenerate(artistId));
      } catch (error) {
        console.error("[MCP] regenerate_stories error:", error);
        return toolError("Failed to queue stories", "INTERNAL_ERROR");
      }
    },
  );
}
