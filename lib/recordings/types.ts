/** A recording as a music service credits it: its title and its artists' IDs there, first credit first. */
export type ServiceRecording = { title: string; artistIds: string[] };
/** A Music Nerd artist on a recording, with the service IDs a player can check them by. */
export type RecordingArtist = {
  id: string;
  name: string;
  spotify: string | null;
  deezer: string | null;
};
/** Who made a recording, as far as Music Nerd knows them, and the service that said so. */
export type Recording = { title: string; artists: RecordingArtist[]; via: "deezer" | "spotify" };
