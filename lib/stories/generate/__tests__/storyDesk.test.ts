import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  verify: vi.fn(),
  review: vi.fn(),
  story: vi.fn(),
  save: vi.fn(),
}));
vi.mock("../verifyStoryDrafts", () => ({ verifyStoryDrafts: m.verify }));
vi.mock("../reviewArtistBatch", () => ({ reviewArtistBatch: m.review }));
vi.mock("../toNewStory", () => ({ toNewStory: m.story }));
vi.mock("../saveStoryNow", () => ({ saveStoryNow: m.save }));
vi.mock("../storyPhotoOf", () => ({ storyPhotoOf: async () => "photo" }));
const { storyDesk } = await import("../storyDesk");

const artist = { id: "a1", name: "Low" } as never;
const page = (index: number, instagram = false) => ({
  index,
  url: "https://example.org/" + index,
  title: "Notes",
  text: "Passage " + index,
  image: null,
  focus: "artist" as const,
  origin: {
    start: 0,
    end: 9,
    digest: String(index).padStart(64, "0"),
    ...(instagram
      ? {
          instagram: {
            postId: "1",
            handle: "low",
            postedAt: "2024-05-01T00:00:00Z",
            revision: "r",
          },
        }
      : {}),
  },
});
const draft = (citIndex: number, kind: "artist" | "discovery" = "artist") => ({
  kind,
  citIndex,
  headline: "Low " + citIndex,
  text: "Detail " + citIndex,
  recommendedArtist: kind === "discovery" ? "Detail" : null,
});
const gate = () => {
  let open = () => {};
  const wait = new Promise<void>(resolve => (open = resolve));
  return { open, wait };
};
const far = () => Date.now() + 5000;

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.verify.mockImplementation(async (drafts, pages) => [{ draft: drafts[0], page: pages[0] }]);
  m.review.mockImplementation(async (_name, items) => items);
  m.story.mockImplementation(async (d, p) => ({ headline: d.headline, origin: p.origin }));
  m.save.mockImplementation(async (_id, story) => "id:" + story.headline);
});

it("saves a story as soon as it passes, without waiting for the others", async () => {
  const slow = gate();
  m.verify.mockImplementation(async (drafts, pages) => {
    if (drafts[0].citIndex === 2) await slow.wait;
    return [{ draft: drafts[0], page: pages[0] }];
  });
  const desk = storyDesk(artist, []);
  const [one, two] = [draft(1), draft(2)];
  desk.offer(one, page(1));
  desk.offer(two, page(2));
  await vi.waitFor(() => expect(m.save).toHaveBeenCalledTimes(1));
  expect(m.save).toHaveBeenCalledWith("a1", expect.objectContaining({ independent: true }));
  slow.open();
  const { saved, rejected } = await desk.close(far());
  expect([...saved.keys()]).toEqual([one, two]);
  expect(saved.get(one)).toEqual({ id: "id:Low 1", key: expect.any(String) });
  expect(rejected.size).toBe(0);
});

it("reviews what is ready together, against the artist's stories and the ones already kept", async () => {
  const editor = gate();
  m.review.mockImplementationOnce(async (_name, items) => {
    await editor.wait;
    return items;
  });
  const history = [{ headline: "Old", text: "Story" }];
  const desk = storyDesk(artist, history);
  desk.offer(draft(1), page(1));
  await vi.waitFor(() => expect(m.review).toHaveBeenCalledTimes(1));
  desk.offer(draft(2), page(2));
  desk.offer(draft(3), page(3));
  await vi.waitFor(() => expect(m.verify).toHaveBeenCalledTimes(3));
  editor.open();
  await desk.close(far());
  expect(m.review).toHaveBeenCalledTimes(2);
  expect(m.review.mock.calls[0][1]).toHaveLength(1);
  expect(m.review.mock.calls[0][2]).toEqual(history);
  expect(m.review.mock.calls[1][1].map((i: { page: { index: number } }) => i.page.index)).toEqual([
    2, 3,
  ]);
  expect(m.review.mock.calls[1][2]).toEqual([
    history[0],
    expect.objectContaining({ headline: "Low 1" }),
  ]);
});

it("reports the editor's and the checker's rejections against the draft as written", async () => {
  m.review.mockImplementation(async (_name, items, _history, reject) => {
    reject(items[0].draft, "editorial_hold");
    return [];
  });
  const desk = storyDesk(artist, []);
  const held = { ...draft(1), headline: " Low 1 " };
  desk.offer(held, page(1));
  const { saved, rejected } = await desk.close(far());
  expect(saved.size).toBe(0);
  expect(rejected.get(held)).toEqual([held, "editorial_hold", undefined]);
  expect(m.save).not.toHaveBeenCalled();
});

it("leaves captions, empty drafts and failed checks or reviews for the job's check", async () => {
  m.verify.mockRejectedValueOnce(new Error("checker down"));
  m.review.mockRejectedValueOnce(new Error("editor down"));
  const desk = storyDesk(artist, []);
  desk.offer(draft(1), page(1, true));
  desk.offer({ ...draft(2), text: "" }, page(2));
  desk.offer(draft(3), page(3));
  desk.offer(draft(4), page(4));
  const { saved, rejected } = await desk.close(far());
  expect(m.verify).toHaveBeenCalledTimes(2);
  expect(saved.size + rejected.size).toBe(0);
});

it("keeps to two discovery stories and one story per passage", async () => {
  const desk = storyDesk(artist, []);
  for (const i of [1, 2, 3]) desk.offer(draft(i, "discovery"), page(i));
  desk.offer(draft(4), page(4));
  desk.offer({ ...draft(4), headline: "Low again" }, page(4));
  const { saved } = await desk.close(far());
  expect([...saved.keys()].map(d => d.headline).sort()).toEqual(["Low 1", "Low 2", "Low 4"]);
});

it("drops a story with no photo, and saves nothing once it is closed", async () => {
  const photo = gate();
  m.story.mockImplementation(async (d, p) => {
    if (d.citIndex === 1) return null;
    await photo.wait;
    return { headline: d.headline, origin: p.origin };
  });
  const desk = storyDesk(artist, []);
  const [bare, late] = [draft(1), draft(2)];
  desk.offer(bare, page(1));
  desk.offer(late, page(2));
  const { saved, rejected } = await desk.close(Date.now() + 30);
  photo.open();
  await new Promise(resolve => setTimeout(resolve, 10));
  expect(rejected.get(bare)?.[1]).toBe("missing_image");
  expect(saved.size).toBe(0);
  expect(m.save).not.toHaveBeenCalled();
  desk.offer(draft(3), page(3));
  expect(m.verify).toHaveBeenCalledTimes(2);
});
