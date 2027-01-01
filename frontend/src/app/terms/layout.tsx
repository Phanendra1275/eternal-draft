import type { Metadata } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://eternal-draft.vercel.app").replace(
  /\/$/,
  ""
);

export const metadata: Metadata = {
  title: "Terms & Conditions — Eternal Draft",
  description:
    "Terms of service governing Eternal Draft's AI video captioning, Auto-Trim, Public Beta access, and exported media rights.",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: "Terms & Conditions — Eternal Draft",
    description:
      "Terms of service governing Eternal Draft's AI video captioning and Auto-Trim studio.",
    url: `${SITE_URL}/terms`,
    siteName: "Eternal Draft",
    type: "website",
  },
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
