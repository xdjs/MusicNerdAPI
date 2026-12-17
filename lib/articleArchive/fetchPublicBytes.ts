import { archiveUrl } from "./archiveUrl";
import { pinnedRequest } from "./pinnedRequest";

const html = ["text/html", "application/xhtml+xml"];
const images = ["image/jpeg", "image/png", "image/webp"];

/** No partial bodies. The regular source reader retains its original 2 MiB limit. */
export async function fetchPublicBytes(
  input: string,
  budgetMs: number,
  kind: "source" | "article" | "image",
) {
  const types = kind === "image" ? images : html;
  const max = kind === "image" ? 5000000 : (kind === "article" ? 6 : 2) * 1024 * 1024;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), Math.min(15000, Math.max(budgetMs, 1)));
  let httpStatus: number | null = null;
  const fail = (status: "blocked" | "unsupported" | "unavailable" | "too_large") => ({
    status,
    httpStatus,
  });
  try {
    let url = new URL(input);
    for (let hop = 0; hop <= 3; hop++) {
      if (kind !== "source" && !archiveUrl(url.href, kind)) return fail("blocked");
      const res = await pinnedRequest(url, abort.signal, types.join(", "));
      if (!res) return fail("blocked");
      httpStatus = res.statusCode ?? null;
      const close = (status: Parameters<typeof fail>[0]) => {
        res.destroy();
        return fail(status);
      };
      if ([301, 302, 303, 307, 308].includes(httpStatus ?? 0)) {
        const next = res.headers.location;
        res.destroy();
        if (!next || hop === 3) return fail("unavailable");
        url = new URL(next, url);
        continue;
      }
      if (httpStatus !== 200)
        return close([401, 403, 429].includes(httpStatus ?? 0) ? "blocked" : "unavailable");
      const media = res.headers["content-type"] ?? "";
      const mime = media.split(";")[0].trim().toLowerCase();
      if (!types.includes(mime) || (res.headers["content-encoding"] ?? "identity") !== "identity")
        return close("unsupported");
      if (Number(res.headers["content-length"]) > max) return close("too_large");
      const parts: Buffer[] = [];
      let bytes = 0;
      for await (const chunk of res) {
        const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        bytes += part.length;
        if (bytes > max) return close("too_large");
        parts.push(part);
      }
      if (
        res.complete === false ||
        (res.headers["content-length"] && Number(res.headers["content-length"]) !== bytes)
      )
        return fail("unavailable");
      const charset = /charset\s*=\s*["']?([^\s;"']+)/i.exec(media)?.[1] ?? "utf-8";
      return {
        status: "ready" as const,
        httpStatus,
        mime,
        charset,
        finalUrl: url.href,
        data: Buffer.concat(parts),
      };
    }
    return fail("unavailable");
  } catch {
    return fail("unavailable");
  } finally {
    clearTimeout(timer);
  }
}
