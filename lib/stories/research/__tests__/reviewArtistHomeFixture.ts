import { a } from "./fixture";

const url = "https://day-one.example.org/";
const apple = "https://music.apple.com/artist/17899";
const ig = "https://www.instagram.com/dayone";
const yt = "https://www.youtube.com/channel/UC0123456789123456789123";
const tiktok = "https://www.tiktok.com/@dayone";
const bio = {
  "@context": "https://schema.org",
  "@type": "MusicGroup",
  name: "Day One",
  url,
  sameAs: [apple, yt, ig, tiktok],
};
const script = (content: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(content)}</script>`;
const binding = {
  artistId: a,
  verifiedHome: url,
  name: "Day One",
  appleArtistId: "17899",
  gaps: ["instagram", "youtube", "tiktok"],
  otherLinks: [],
};
const page = { resolvedUrl: url, html: script(bio) };
const ytLead = { platform: "youtube", url: yt };
const igLead = { platform: "instagram", url: ig };
const ttLead = { platform: "tiktok", url: tiktok };

export { url, apple, ig, yt, tiktok, bio, script, binding, page, ytLead, igLead, ttLead };
