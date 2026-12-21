import { beforeEach, vi } from "vitest";

/** The handler's collaborators, mocked for `postArtistStoriesHandler*.test.ts`. */
export const m = {
  validate: vi.fn(),
  artist: vi.fn(),
  queue: vi.fn(),
  credits: vi.fn(),
  limit: vi.fn(),
  researched: vi.fn(),
  real: vi.fn(),
  recording: vi.fn(),
  recordingCredits: vi.fn(),
  recent: vi.fn(),
  read: vi.fn(),
  owed: vi.fn(),
};
vi.mock("@/lib/stories/artistStoriesOwed", () => ({ artistStoriesOwed: m.owed }));
vi.mock("@/lib/stories/recordingIsArtists", () => ({ recordingIsArtists: m.recording }));
vi.mock("@/lib/stories/recordingCreditsOf", () => ({ recordingCreditsOf: m.recordingCredits }));
vi.mock("@/lib/stories/songIsArtists", () => ({ songIsArtists: m.real }));
vi.mock("@/lib/stories/songAlreadyResearched", () => ({ songAlreadyResearched: m.researched }));
vi.mock("@/lib/stories/storyResearchLimitReached", () => ({
  storyResearchLimitReached: m.limit,
}));
vi.mock("@/lib/stories/songCreditsOf", () => ({ songCreditsOf: m.credits }));
vi.mock("@/lib/auth/validateSignedInArtistRequest", () => ({
  validateSignedInArtistRequest: m.validate,
}));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/queueStoriesGenerate", () => ({ queueStoriesGenerate: m.queue }));
vi.mock("@/lib/stories/storiesFinishedRecently", () => ({ storiesFinishedRecently: m.recent }));
vi.mock("@/lib/stories/readArtistStories", () => ({ readArtistStories: m.read }));

export const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
export const NONE = { track: null, album: null };
/** What `readArtistStories` answers by default: nothing saved yet, a job running. */
export const VIEW = { generating: true, stories: { track: [], album: [], artist: [] } };
export const req = (body?: string) => new Request("https://api/x", { method: "POST", body });

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.validate.mockResolvedValue({ artistId: ARTIST, userId: "u1" });
  m.artist.mockResolvedValue({ id: ARTIST });
  m.queue.mockResolvedValue({ jobId: "j1", alreadyRunning: false });
  m.recent.mockResolvedValue(false);
  m.read.mockResolvedValue(VIEW);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
