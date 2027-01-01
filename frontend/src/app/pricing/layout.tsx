import type { Metadata } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://eternal-draft.vercel.app").replace(
  /\/$/,
  ""
);

export const metadata: Metadata = {
  title: "Pricing — Eternal Draft",
  description:
    "Explore Eternal Draft plans and Public Beta access for word-timed AI video captions across 82 languages, 22 TXTFX templates, Auto-Trim, and exports up to 4K.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Pricing — Eternal Draft",
    description:
      "Explore Eternal Draft plans and Public Beta access for word-timed AI video captions, 22 TXTFX templates, Auto-Trim, and 4K exports.",
    url: `${SITE_URL}/pricing`,
    siteName: "Eternal Draft",
    type: "website",
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
