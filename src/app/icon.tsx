import { ImageResponse } from "next/og";

export const size = {
  width: 192,
  height: 192,
};

export const contentType = "image/png";

export default function Icon() {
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
          borderRadius: 44,
        }}
      >
        <div
          style={{
            display: "flex",
            position: "relative",
            width: 128,
            height: 128,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Crescent: gold ring with an emerald cut-out */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 112,
              height: 112,
              display: "flex",
              borderRadius: "50%",
              border: "10px solid #c59b27",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 26,
              top: -8,
              width: 100,
              height: 100,
              display: "flex",
              borderRadius: "50%",
              backgroundColor: "#0e5b3a",
            }}
          />

          {/* Star built from two rotated squares */}
          <div
            style={{
              position: "absolute",
              right: 4,
              top: 34,
              width: 26,
              height: 26,
              display: "flex",
              backgroundColor: "#f2e2ac",
              transform: "rotate(45deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 4,
              top: 34,
              width: 26,
              height: 26,
              display: "flex",
              backgroundColor: "#f2e2ac",
            }}
          />
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
