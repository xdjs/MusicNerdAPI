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
