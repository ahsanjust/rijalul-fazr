import { ImageResponse } from "next/og";

/**
 * Generates the Rijalul-Fazr crescent-and-star PNG app icon at the given pixel size.
 */
export function buildBrandIconResponse(px: number): ImageResponse {
  const s = (n: number) => Math.round((n / 192) * px);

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
          borderRadius: s(44),
        }}
      >
        <div
          style={{
            display: "flex",
            position: "relative",
            width: s(128),
            height: s(128),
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
              width: s(112),
              height: s(112),
              display: "flex",
              borderRadius: "50%",
              border: `${s(10)}px solid #c59b27`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: s(26),
              top: -s(8),
              width: s(100),
              height: s(100),
              display: "flex",
              borderRadius: "50%",
              backgroundColor: "#0e5b3a",
            }}
          />

          {/* Star built from two rotated squares */}
          <div
            style={{
              position: "absolute",
              right: s(4),
              top: s(34),
              width: s(26),
              height: s(26),
              display: "flex",
              backgroundColor: "#f2e2ac",
              transform: "rotate(45deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: s(4),
              top: s(34),
              width: s(26),
              height: s(26),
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
