import type { Metadata } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://eternal-draft.vercel.app").replace(
  /\/$/,
  ""
);

export const metadata: Metadata = {
  title: "Version Log — Eternal Draft",
  description:
    "Release notes and product updates for Eternal Draft — caption timing upgrades, TXTFX templates, Auto-Trim, export quality, and new Indian languages.",
  alternates: { canonical: "/changelog" },
  openGraph: {
    title: "Version Log — Eternal Draft",
    description:
      "Latest releases and changelog updates for Eternal Draft AI Video Captions & Auto-Trim Studio.",
    url: `${SITE_URL}/changelog`,
    siteName: "Eternal Draft",
    type: "website",
  },
};

export default function ChangelogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
