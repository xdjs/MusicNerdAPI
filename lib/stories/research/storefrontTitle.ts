import { normalizeCreditName } from "./normalizeCreditName";
export const storefrontTitle = (name: string) =>
  normalizeCreditName(name)
    .replace(/[’]/gu, "'")
    .replace(/[^\p{L}\p{M}\p{N}']+/gu, " ")
    .trim();
