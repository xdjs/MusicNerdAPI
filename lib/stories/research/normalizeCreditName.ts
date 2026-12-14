export const normalizeCreditName = (name: string) =>
  name.normalize("NFC").trim().toLowerCase().replace(/\s+/gu, " ");
