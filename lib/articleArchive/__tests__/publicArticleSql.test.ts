import { it, expect } from "vitest";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { publicArticleSql } from "../publicArticleSql";

it("requires a current public parent, current edition and no veto at the original or final URL", () => {
  const { text } = renderSql(publicArticleSql());
  expect(text).toContain("v.status='approved'");
  expect(text).toContain("a.vault_hash");
  expect(text).toContain("stories.source_url");
  expect(text).toContain("a.final_url");
  expect(text).toContain("q.url");
  expect(text).toContain("q.status='ready'");
  expect(text).toContain("a.digest=q.current_digest");
  expect(text).toContain("artist_research_candidates");
});
it("admits current public evidence without needing a story, but never a changed candidate or upload", () => {
  const { text } = renderSql(publicArticleSql());
  for (const clause of [
    "artist_research_evidence",
    "current_revision",
    "original_text",
    "v.origin",
    "current_digest",
  ])
    expect(text).toContain(clause);
});
