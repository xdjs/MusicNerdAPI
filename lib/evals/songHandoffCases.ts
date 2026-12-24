/** One song whose research is replayed: a staging artist and a song of theirs. */
export type SongHandoffCase = { key: string; artistId: string; artistName: string; track: string };

/**
 * The songs the hand-off suite replays, fixed before the first run (2026-12-21). Staging artist
 * IDs. Chosen to spread what may decide the answer: heavily documented and barely documented
 * artists, one-word and long titles, artists with and without stories of their own. The first
 * is the song where the question came up.
 */
export const SONG_HANDOFF_CASES: SongHandoffCase[] = [
  [
    "10cc-worst-band",
    "66a06635-6536-4a28-b2fb-a8503ad3d8f9",
    "10cc",
    "The Worst Band In The World",
  ],
  ["ginuwine-pony", "d875f238-a183-4f88-a8a6-a9e195913e8c", "Ginuwine", "Pony"],
  ["blackstreet-no-diggity", "a33b40b5-d10d-475a-8a80-fd8b240c8089", "Blackstreet", "No Diggity"],
  ["112-peaches-cream", "63888075-5c21-4554-82a0-c6d993eec251", "112", "Peaches & Cream"],
  ["fleetwood-mac-the-chain", "0beb097b-a949-44f0-a768-c87c17d07732", "Fleetwood Mac", "The Chain"],
  [
    "destinys-child-say-my-name",
    "2edb5ded-b8f0-45a0-a0f6-7ab8e6f2f1e1",
    "Destiny's Child",
    "Say My Name",
  ],
  [
    "radiohead-paranoid-android",
    "53bac261-74f1-4c69-a826-f275728d7a1f",
    "Radiohead",
    "Paranoid Android",
  ],
  ["prince-when-doves-cry", "7f65a38c-5d3f-4a9d-9cdb-a355bd276a97", "Prince", "When Doves Cry"],
  ["steely-dan-deacon-blues", "c51555fa-ae06-4240-abe1-5c1ea59a94cd", "Steely Dan", "Deacon Blues"],
  [
    "talking-heads-once-in-a-lifetime",
    "c74738f2-a5d8-40fc-970f-377ec9bc52af",
    "Talking Heads",
    "Once in a Lifetime",
  ],
  ["outkast-ms-jackson", "86579f0e-7279-422b-adb9-5340f2300b8a", "OutKast", "Ms. Jackson"],
  ["kygo-firestone", "20af74a8-5265-4f2e-82c2-55ddc3fb68c1", "Kygo", "Firestone"],
  ["10-years-wasteland", "63a5ba42-c3df-45f6-bb09-e47621d11151", "10 Years", "Wasteland"],
  ["jamie-foxx-extravaganza", "060a0f01-beb1-4108-a90b-388b45dffe93", "Jamie Foxx", "Extravaganza"],
  [
    "tame-impala-the-less-i-know",
    "4554f023-d0af-433e-9065-f6556b72d1d2",
    "Tame Impala",
    "The Less I Know the Better",
  ],
  ["low-lullaby", "c8f47a81-5405-4c5a-8a67-79a703e4cbfe", "Low", "Lullaby"],
].map(([key, artistId, artistName, track]) => ({ key, artistId, artistName, track }));
