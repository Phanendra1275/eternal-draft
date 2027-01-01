import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Eternal Draft — AI Video Captions & Auto-Trim Studio",
    short_name: "Eternal Draft",
    description:
      "82 languages (14 Indian, 68 international). One studio. Word-timed captions, 22 TXTFX templates, and AI Auto-Trim for creators.",
    start_url: "/",
    display: "standalone",
    background_color: "#08090A",
    theme_color: "#0284C7",
    icons: [
      {
        src: "/eternal-draft-icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
