import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { storyTargetInput } from "@/lib/mcp/storyTargetInput";
import { toolError } from "@/lib/mcp/toolError";
import { toolText } from "@/lib/mcp/toolText";
import { readArtistStories } from "@/lib/stories/readArtistStories";
import { storyTargetSchema } from "@/lib/stories/storyTargetSchema";

/**
 * Registers `get_stories`: stories for an artist, album or track, like
 * `GET /api/artist/{id}/stories`, for anyone signed in.
 *
 * @param server - The server to register on.
 * @returns The registered tool.
 */
export function registerGetStoriesTool(server: McpServer) {
  return server.registerTool(
    "get_stories",
    {
      title: "Get Stories",
      description:
        "Get stories for an artist, album or track, newest first, and whether more are being generated (`generating`). Use it to check on generate_stories.",
      inputSchema: {
        artistId: z.string().uuid().describe("The UUID of the artist in MusicNerd"),
        ...storyTargetInput,
      },
    },
    async ({ artistId, track, album }) => {
      try {
        if (!(await getArtistById(artistId))) return toolError("Artist not found", "NOT_FOUND");
        return toolText({
          artistId,
          ...(await readArtistStories(artistId, storyTargetSchema.parse({ track, album }))),
        });
      } catch (error) {
        console.error("[MCP] get_stories error:", error);
        return toolError("Failed to get stories", "INTERNAL_ERROR");
      }
    },
  );
}
