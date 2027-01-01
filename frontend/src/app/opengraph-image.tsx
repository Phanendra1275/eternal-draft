import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";
export const alt = "Eternal Draft — AI Video Captions & Auto-Trim Studio";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "radial-gradient(circle at 80% 15%, rgba(73,176,234,0.28) 0%, rgba(8,9,10,0) 48%), linear-gradient(135deg, #07090D 0%, #0D131C 100%)",
          color: "#F8FAFC",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #38BDF8 0%, #0369A1 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 800,
                color: "#05080F",
              }}
            >
              E
            </div>
            <div style={{ display: "flex", fontSize: "34px", fontWeight: 800, letterSpacing: "-0.03em" }}>
              <span>eternal</span>
              <span style={{ color: "#49B0EA" }}>Draft</span>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(52,211,153,0.4)",
              background: "rgba(16,185,129,0.14)",
              color: "#6EE7B7",
              fontSize: "18px",
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            PUBLIC BETA · FREE
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "72px",
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: "-0.04em",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span>Human-Grade Natural</span>
            <span style={{ color: "#49B0EA" }}>Caption Studio</span>
          </div>
          <div style={{ fontSize: "28px", color: "#CBD5E1", lineHeight: 1.35 }}>
            82 languages · 22 TXTFX templates · AI Auto-Trim · Crisp 4K MP4 &amp; SRT exports.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "20px",
            color: "#94A3B8",
            letterSpacing: "0.04em",
          }}
        >
          <span>eternal-draft.vercel.app</span>
          <span style={{ color: "#49B0EA", fontWeight: 600 }}>100% Free during Public Beta</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
