import { createHash } from "node:crypto";
import sharp from "sharp";
import { namesArtist } from "@/lib/stories/generate/namesArtist";
import { isJunkImageUrl } from "@/lib/stories/generate/isJunkImageUrl";
import { fetchPublicBytes } from "./fetchPublicBytes";
import type { Article, Photo, Topic, ArchivedImage } from "./types";

async function load(photo: Photo, deadline: number): Promise<ArchivedImage> {
  const time = Math.min(4500, deadline - Date.now());
  if (time < 100) return { ...photo, status: "unavailable", finalUrl: null };
  const file = await fetchPublicBytes(photo.url, time, "image");
  if (file.status !== "ready") return { ...photo, status: file.status, finalUrl: null };
  const { data: content, finalUrl, mime } = file;
  const unsupported = { ...photo, finalUrl, status: "unsupported" as const };
  if (content.length < 5000 || isJunkImageUrl(finalUrl)) return unsupported;
  try {
    const image = sharp(content, { limitInputPixels: 24_000_000, failOn: "warning" });
    const { format, width, height, pages } = await image.metadata();
    if (
      !["jpeg", "png", "webp"].includes(format) ||
      mime !== "image/" + format ||
      width < 240 ||
      height < 160 ||
      (pages ?? 1) > 1
    )
      return unsupported;
    await image.resize(16, 16).toBuffer();
    const digest = createHash("sha256").update(content).digest("hex");
    return { ...photo, finalUrl, mime, status: "saved", content, digest };
  } catch {
    return unsupported;
  }
}

/** Download photos from the verified page, with no storage bucket or public URL. */
export async function archiveImages(
  page: Article,
  name: string,
  subjects: Topic[],
  deadline: number,
) {
  const relevant = page.images.filter(p => {
    const path = new URL(p.url).pathname;
    if (/(?:970x250|728x90|300x250|160x600|320x50|banner[-_]?ad)/i.test(path)) return false;
    const caption = (p.caption ?? "").replace(/(\D)\d{1,3}$/u, "$1");
    const subject = [name, ...subjects.map(t => t.name)].some(label => namesArtist(caption, label));
    if (subject) return true;
    if (!namesArtist(page.title, name)) return false;
    if (!caption) return p.cover;
    const filename = path.split("/").pop()?.replace(/[-_]+/g, " ") ?? "";
    return !!p.credit && /^(photo|image|credit)/i.test(caption) && namesArtist(filename, name);
  });
  const result: ArchivedImage[] = [];
  for (let i = 0; i < relevant.length; i += 2) {
    const group = relevant.slice(i, i + 2);
    result.push(...(await Promise.all(group.map((p, j) => load(p, i + j < 6 ? deadline : 0)))));
  }
  return result;
}
