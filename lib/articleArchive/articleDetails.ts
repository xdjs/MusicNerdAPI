import { parse, type DefaultTreeAdapterMap } from "parse5";
import { archiveUrl } from "./archiveUrl";
import { isJunkImageUrl } from "@/lib/stories/generate/isJunkImageUrl";
type Node = DefaultTreeAdapterMap["node"];
type Image = { url: string; caption: string | null; credit: string | null; cover: boolean };

const text = (n: Node): string =>
  "value" in n ? n.value : "childNodes" in n ? n.childNodes.map(text).join("") : "";

/** Collect publisher metadata and image provenance. The identity step filters photos by subject. */
export function articleDetails(html: string, base: string) {
  const images = new Map<string, Image>();
  const meta = new Map<string, string>();
  let title = "";
  function image(src: string | undefined, caption?: string, cover = false) {
    if (!src) return;
    try {
      const u = new URL(src, base);
      u.hash = "";
      const url = archiveUrl(u.href, "image");
      if (!url || isJunkImageUrl(url)) return;
      const old = images.get(url);
      const label = caption?.trim().replace(/\s+/g, " ").slice(0, 600) || old?.caption || null;
      const credit =
        label
          ?.match(/(?:photo(?:graph|graphy)?|image|credit)s?\s*(?:by|credit|:|©)[:\s]*(.+)$/i)?.[1]
          ?.trim() ?? null;
      images.set(url, { url, caption: label, credit, cover: cover || !!old?.cover });
    } catch {
      return;
    }
  }
  function visit(n: Node, caption?: string) {
    if (
      [
        "script",
        "style",
        "template",
        "noscript",
        "nav",
        "aside",
        "footer",
        "form",
        "dialog",
        "button",
      ].includes(n.nodeName)
    )
      return;
    if ("attrs" in n) {
      const a = Object.fromEntries(n.attrs.map(t => [t.name, t.value]));
      if (a.hidden !== undefined || a["aria-hidden"] === "true") return;
      if (n.nodeName === "title") title = text(n).trim();
      if (n.nodeName === "meta" && a.content)
        meta.set((a.property ?? a.name ?? "").toLowerCase(), a.content.trim());
      if (n.nodeName === "figure") {
        const c =
          n.childNodes.find(k => k.nodeName === "figcaption") ??
          n.childNodes.find(
            k =>
              "attrs" in k &&
              k.attrs.some(at => at.name === "class" && at.value.includes("image-caption")),
          );
        if (c) caption = text(c);
      }
      if (
        n.nodeName === "img" &&
        (!a.width || Number(a.width) >= 120) &&
        (!a.height || Number(a.height) >= 100)
      ) {
        image(a["data-src"] ?? a["data-lazy-src"] ?? a.src, caption || a.alt);
      }
    }
    if ("childNodes" in n) for (const child of n.childNodes) visit(child, caption);
  }
  visit(parse(html));
  image(meta.get("og:image") ?? meta.get("twitter:image"), meta.get("og:image:alt"), true);
  return {
    title: (meta.get("og:title") || title || new URL(base).hostname).slice(0, 290),
    byline: meta.get("author")?.slice(0, 300) || null,
    images: [...images.values()],
  };
}
