import type { Metadata } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://eternal-draft.vercel.app").replace(
  /\/$/,
  ""
);

export const metadata: Metadata = {
  title: "Privacy Policy — Eternal Draft",
  description:
    "Learn how Eternal Draft handles uploaded videos, account data, project retention, and security across our web captioning studio.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: "Privacy Policy — Eternal Draft",
    description:
      "How Eternal Draft handles uploaded media, project storage, and user privacy.",
    url: `${SITE_URL}/privacy`,
    siteName: "Eternal Draft",
    type: "website",
  },
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
