import { ImageResponse } from "next/og";

/**
 * Generates the Rijalul-Fazr crescent-and-star PNG app icon at the given pixel size.
 *
 * With `maskable: true` the container is squared off (Android adaptive masks
 * crop the outer edges, so rounded corners would leave pale gaps) and the
 * artwork is scaled into the central ~66% safe zone so circle, squircle and
 * teardrop masks never clip the crescent or star.
 */
export function buildBrandIconResponse(
  px: number,
  options?: { maskable?: boolean }
): ImageResponse {
  const isMaskable = options?.maskable === true;
  // Uniform artwork scale; 1 keeps the "any" icons pixel-identical.
  const artScale = isMaskable ? 0.78 : 1;
  const s = (n: number) => Math.round((n / 192) * px);
  const art = (n: number) => Math.round(((n / 192) * px) * artScale);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0e5b3a",
          borderRadius: isMaskable ? 0 : s(44),
        }}
      >
        <div
          style={{
            display: "flex",
            position: "relative",
            width: art(128),
            height: art(128),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Crescent: gold ring with emerald cut-out */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: art(112),
              height: art(112),
              display: "flex",
              borderRadius: "50%",
              border: `${art(10)}px solid #c59b27`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: art(26),
              top: -art(8),
              width: art(100),
              height: art(100),
              display: "flex",
              borderRadius: "50%",
              backgroundColor: "#0e5b3a",
            }}
          />

          {/* Star built from two rotated squares */}
          <div
            style={{
              position: "absolute",
              right: art(4),
              top: art(34),
              width: art(26),
              height: art(26),
              display: "flex",
              backgroundColor: "#f2e2ac",
              transform: "rotate(45deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: art(4),
              top: art(34),
              width: art(26),
              height: art(26),
              display: "flex",
              backgroundColor: "#f2e2ac",
            }}
          />
        </div>
      </div>
    ),
    {
      width: px,
      height: px,
    }
  );
}
