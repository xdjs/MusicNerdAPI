import { lookup } from "node:dns/promises";
import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { isPublicAddress } from "@/lib/sourceExtraction/isPublicAddress";
import { publicKnowledgeUrl } from "@/lib/knowledge/publicKnowledgeUrl";

/** Pin the exact checked address on each request. Call again for every redirect. */
export async function pinnedRequest(url: URL, signal: AbortSignal, accept: string) {
  if (!publicKnowledgeUrl(url.href)) return null;
  signal.throwIfAborted();
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    (isIP(host) && !isPublicAddress(host))
  )
    return null;
  const addresses = isIP(host)
    ? [{ address: host, family: isIP(host) }]
    : await new Promise<{ address: string; family: number }[]>((resolve, reject) => {
        const onAbort = () => reject(new Error("Fetch timeout"));
        signal.addEventListener("abort", onAbort, { once: true });
        lookup(host, { all: true })
          .then(resolve, reject)
          .finally(() => signal.removeEventListener("abort", onAbort));
      });
  if (!addresses.length || addresses.some(a => !isPublicAddress(a.address))) return null;
  signal.throwIfAborted();
  const address = addresses[0];
  return new Promise<IncomingMessage>((resolve, reject) => {
    const req = (url.protocol === "https:" ? httpsRequest : httpRequest)(
      url,
      {
        agent: false,
        signal: signal,
        headers: {
          "User-Agent": "MusicNerdSourceReader/1.0",
          Accept: accept,
          "Accept-Encoding": "identity",
        },
        lookup: (_hostname, options, callback) => {
          if (options.all) callback(null, [address]);
          else callback(null, address.address, address.family);
        },
      },
      resolve,
    );
    req.on("error", reject);
    req.end();
  });
}
