export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.rijalul-fazr.bond";

export const SITE_HOST = new URL(SITE_URL).host;
