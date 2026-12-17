import { MockLanguageModelV4 } from "ai/test";
import { simulateReadableStream } from "ai";
const finish = (unified: "stop" | "tool-calls") => ({
  type: "finish" as const,
  finishReason: { unified, raw: undefined },
  usage: {
    inputTokens: { total: 2, noCache: 2, cacheRead: undefined, cacheWrite: undefined },
    outputTokens: { total: 1, text: 1, reasoning: undefined },
  },
});
export function archiveModel() {
  return new MockLanguageModelV4({
    doStream: [
      {
        stream: simulateReadableStream({
          chunks: [
            {
              type: "tool-call" as const,
              toolCallId: "c",
              toolName: "searchPassages",
              input: JSON.stringify({ query: "tape machine" }),
            },
            finish("tool-calls"),
          ],
        }),
      },
      {
        stream: simulateReadableStream({
          chunks: [
            { type: "text-start" as const, id: "t" },
            { type: "text-delta" as const, id: "t", delta: "A tape machine [1]." },
            { type: "text-end" as const, id: "t" },
            finish("stop"),
          ],
        }),
      },
    ],
  });
}
