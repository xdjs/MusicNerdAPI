import { parse, type DefaultTreeAdapterMap } from "parse5";
import { homeArtistSchema } from "./schemas";

// No graph traversal or remote context resolution. Only a single root artist.
export function readHomeMetadata(html: string) {
  const nodes: DefaultTreeAdapterMap["node"][] = [parse(html)];
  const anchors: string[] = [];
  const scripts: string[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if ("childNodes" in node) {
      if (nodes.length + node.childNodes.length > 20000) return null;
      for (const child of node.childNodes) nodes.push(child);
    }
    if (!("tagName" in node)) continue;
    if (node.tagName === "a") {
      const link = node.attrs.find(a => a.name === "href")?.value;
      if (link) anchors.push(link);
    }
    if (
      node.tagName !== "script" ||
      node.attrs
        .find(a => a.name === "type")
        ?.value.trim()
        .toLowerCase() !== "application/ld+json"
    )
      continue;
    const first = node.childNodes[0];
    if (!first || !("value" in first) || first.value.length > 65536) return null;
    scripts.push(first.value);
  }
  if (scripts.length !== 1 || anchors.length > 500) return null;
  try {
    const result = homeArtistSchema.safeParse(JSON.parse(scripts[0]));
    return result.success ? { bio: result.data, anchors } : null;
  } catch {
    return null;
  }
}
