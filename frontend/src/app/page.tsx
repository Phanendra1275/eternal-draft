import type { Metadata } from "next";
import { HOME_FAQS } from "@/components/landing/homeFaqs";
import { HomePageClient } from "@/components/landing/HomePageClient";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://eternal-draft.vercel.app").replace(
  /\/$/,
  ""
);

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
  openGraph: {
    url: SITE_URL,
  },
};

export default function HomePage() {
  const softwareSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Eternal Draft",
    url: SITE_URL,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    description:
      "82 languages (14 Indian, 68 international). Word-timed captions, 22 TXTFX templates, AI Auto-Trim, and crisp 4K MP4 or SRT exports.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
    },
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: HOME_FAQS.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <HomePageClient />
    </>
  );
}
