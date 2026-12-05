import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Serves the Rijalul-Fazr PNG app icon at the requested pixel size.
 *
 * With `maskable: true` the full-bleed square artwork keeps the crescent,
 * mosque, and dawn sun inside the central safe zone so Android adaptive masks
 * (circle, squircle, teardrop) never clip edges or leave pale corners.
 */
export function buildBrandIconResponse(
  px: number,
  options?: { maskable?: boolean }
): Response {
  const isMaskable = options?.maskable === true;
  const fileName = isMaskable
    ? "icon-maskable-512.png"
    : px <= 192
      ? "icon-192.png"
      : "icon-512.png";

  const bytes = readFileSync(
    path.join(process.cwd(), "public", "icons", fileName)
  );

  return new Response(bytes, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600, must-revalidate",
    },
  });
}
