import sharp from "sharp";
import { expect, it } from "vitest";
import { isBlankImage } from "../isBlankImage";

const flat = (r: number, g: number, b: number) =>
  sharp({ create: { width: 64, height: 32, channels: 3, background: { r, g, b } } })
    .png()
    .toBuffer();
const photo = (mean: number) =>
  sharp({
    create: {
      width: 64,
      height: 32,
      channels: 3,
      background: { r: mean, g: mean, b: mean },
      noise: { type: "gaussian", mean, sigma: 40 },
    },
  })
    .jpeg()
    .toBuffer();

it("skips a nearly black card, like a publisher's dark share image", async () => {
  expect(await isBlankImage(await flat(6, 16, 24))).toBe(true);
  expect(await isBlankImage(await photo(8))).toBe(true);
});

it("skips one flat colour, however bright", async () => {
  expect(await isBlankImage(await flat(255, 255, 255))).toBe(true);
  expect(await isBlankImage(await flat(200, 40, 40))).toBe(true);
});

it("keeps a photo, including a dim one", async () => {
  expect(await isBlankImage(await photo(128))).toBe(false);
  expect(await isBlankImage(await photo(60))).toBe(false);
});

it("leaves a file it cannot read to the other checks", async () => {
  expect(await isBlankImage(Buffer.from(new Uint8Array(20_000)))).toBe(false);
});
