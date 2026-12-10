import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { storyTargetInput } from "@/lib/mcp/storyTargetInput";
import { toolError } from "@/lib/mcp/toolError";
import { toolText } from "@/lib/mcp/toolText";
import { readArtistStories } from "@/lib/stories/readArtistStories";
import { storyTargetSchema } from "@/lib/stories/storyTargetSchema";

/**
 * Registers `get_artist_stories`: an artist's current stories, like
 * `GET /api/artist/{id}/stories`, for anyone signed in; optionally a track's or album's.
 *
 * @param server - The server to register on.
 * @returns The registered tool.
 */
export function registerGetArtistStoriesTool(server: McpServer) {
  return server.registerTool(
    "get_artist_stories",
    {
      title: "Get Artist Stories",
      description:
        "Get every story an artist has, newest first, and whether a new set is being made (`regenerating`). With `track` and/or `album`, that track's or album's stories, falling back to the album's, then the artist's; `level` says which. Use it to check on regenerate_stories.",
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
        console.error("[MCP] get_artist_stories error:", error);
        return toolError("Failed to get stories", "INTERNAL_ERROR");
      }
    },
  );
}
