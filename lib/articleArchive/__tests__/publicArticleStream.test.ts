import { it, expect } from "vitest";
import { publicArticleStream } from "../publicArticleStream";
it("shows a bounded excerpt, never passes a full archive passage to the browser, and keeps document IDs", async () => {
  const result = {
    type: "tool-output-available" as const,
    toolCallId: "abc",
    output: {
      articles: [{ n: 3, title: "Article", passage: "Tape ".repeat(170) + "private remainder" }],
      documents: [{ n: 3, sourceKind: "article" }],
    },
  };
  const out = await new ReadableStream({
    start(c) {
      c.enqueue(result);
      c.close();
    },
  })
    .pipeThrough(publicArticleStream())
    .getReader()
    .read();
  expect(JSON.stringify(out)).toContain("Tape");
  expect(JSON.stringify(out)).toContain('"sourceKind":"article"');
  expect(JSON.stringify(out)).not.toContain("private remainder");
  expect(result.output.articles[0].passage).toContain("private remainder");
});
it("picks a relevant excerpt, even when the match is near the end of the selected passage", async () => {
  const stream = new ReadableStream({
    start(c) {
      c.enqueue({
        type: "tool-input-available",
        toolCallId: "x",
        toolName: "searchPassages",
        input: { query: "who played the accordion" },
      });
      c.enqueue({
        type: "tool-output-available",
        toolCallId: "x",
        output: {
          articles: [
            {
              n: 2,
              title: "Interview",
              passage: "Early paragraph. ".repeat(30) + "She played the accordion on the demo.",
            },
          ],
        },
      });
      c.close();
    },
  }).pipeThrough(publicArticleStream());
  const reader = stream.getReader();
  await reader.read();
  const { value: article } = await reader.read();
  expect(JSON.stringify(article)).toContain("accordion");
  expect(JSON.stringify(article)).not.toContain("Early paragraph. ".repeat(10));
});
