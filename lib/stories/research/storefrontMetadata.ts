import { parse, type DefaultTreeAdapterMap } from "parse5";
export function storefrontMetadata(html: string): unknown {
  const queue: DefaultTreeAdapterMap["node"][] = [parse(html)];
  let json: string | undefined;
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i];
    if ("childNodes" in n) {
      if (queue.length + n.childNodes.length > 20000) return null;
      for (const next of n.childNodes) queue.push(next);
    }
    if (
      !("tagName" in n) ||
      n.tagName !== "script" ||
      n.attrs
        .find(a => a.name === "type")
        ?.value.trim()
        .toLowerCase() !== "application/ld+json"
    )
      continue;
    const [text] = n.childNodes;
    if (json !== undefined || !text || !("value" in text) || text.value.length > 150000)
      return null;
    json = text.value;
  }
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}
