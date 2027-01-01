import type { Metadata } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://eternal-draft.vercel.app").replace(
  /\/$/,
  ""
);

export const metadata: Metadata = {
  title: "Creator Program — Eternal Draft",
  description:
    "Preview Eternal Draft's upcoming Creator Affiliate Program terms and status during Public Beta.",
  alternates: { canonical: "/creators" },
  openGraph: {
    title: "Creator Program — Eternal Draft",
    description:
      "Preview Eternal Draft's upcoming Creator Affiliate Program status during Public Beta.",
    url: `${SITE_URL}/creators`,
    siteName: "Eternal Draft",
    type: "website",
  },
};

export default function CreatorsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
