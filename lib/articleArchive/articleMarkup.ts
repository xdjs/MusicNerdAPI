import { parse, serialize, type DefaultTreeAdapterMap } from "parse5";
type Node = DefaultTreeAdapterMap["node"];
const noise =
  /(^|[\s_-])(sidebar|right-?rail|newsletter|recirc|more-from|more-like-this|related-(posts|articles)|widgets-footer|social-share|share-buttons|wp-block-query|advertisement|ad-slot|comments)(?:$|[\s_-])/i;

/** Remove publisher furniture embedded inside the article. Leave interview body,
 * headings, inline photographs and the final paragraphs in their original order. */
export function articleMarkup(html: string) {
  const root = parse(html);
  let byline: string | null = null,
    leadCredit: string | null = null;
  function visit(node: Node, parent = "", inAuthor = false, depth = 0): string | null {
    if (depth > 150) throw Error("Deep document");
    if ("value" in node) return node.value.slice(0, 320);
    if (!("childNodes" in node)) return "";
    if (["script", "style", "head", "svg", "template", "noscript"].includes(node.nodeName))
      return "";
    if (["nav", "aside", "footer", "form", "dialog", "button"].includes(node.nodeName)) return null;
    const a = "attrs" in node ? Object.fromEntries(node.attrs.map(t => [t.name, t.value])) : {};
    const identity = (a.class ?? "") + " " + (a.id ?? "");
    const removable =
      !["html", "body", "article", "main"].includes(node.nodeName) &&
      noise.test(identity.replace(/\b(?:has|with|no)[-_][a-z-]+/gi, ""));
    if (removable || a.hidden !== undefined || a["aria-hidden"] === "true") return null;
    let text = "";
    const author = /(^|[\s_-])author($|[\s_-])/i.test(identity);
    node.childNodes = node.childNodes.filter(child => {
      const part = visit(child, node.nodeName, author, depth + 1);
      if (part === null) return false;
      if (text.length < 320) text += part;
      return true;
    });
    const line = text.trim().replace(/\s+/g, " ");
    if (line.length > 300) return line;
    if (
      /^(share article|share:|copied to clipboard|follow us on discover|subscribe)$/i.test(line) &&
      !["p", "blockquote"].includes(node.nodeName)
    )
      return null;
    if (/^(sign up|subscribe)\b.{0,190}\b(newsletter|substack|dispatches|subscribe)\b/i.test(line))
      return null;
    if (parent === "main" && /^(read next|news|listen|reviews|subscribe)$/i.test(line)) return null;
    if (
      !byline &&
      line.length > 1 &&
      line.length < 110 &&
      (/(^|[\s_-])(author-name|byline)($|[\s_-])/i.test(identity) ||
        (inAuthor && /^by\s/i.test(line)) ||
        (node.nodeName === "a" && (a.rel === "author" || /\/authors?\//i.test(a.href ?? ""))) ||
        (/\bcredit\b/i.test(identity) && /^words:/i.test(line)))
    )
      byline = line.replace(/^(?:by\s+|words:\s*)/i, "");
    if (!leadCredit && /\bcredit\b/i.test(identity))
      leadCredit = line.match(/^photos?(?:graphy)?(?: by|:)\s+(.{1,150})$/i)?.[1] ?? null;
    return line;
  }
  visit(root);
  return { html: serialize(root), byline, leadCredit };
}
