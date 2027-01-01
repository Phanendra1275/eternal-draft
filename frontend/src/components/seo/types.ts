import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://eternal-draft.vercel.app"
).replace(/\/$/, "");

export interface SeoFaqItem {
  q: string;
  a: string;
}

export interface SeoFeatureItem {
  eyebrow: string;
  title: string;
  body: string;
}

export interface SeoStepItem {
  num: string;
  title: string;
  body: string;
}

export interface SeoPreviewMode {
  id: string;
  label: string;
  badge: string;
  words: string[];
  fontFamily: string;
  textClassName: string;
  captionNote: string;
  intervalMs?: number;
}

export interface SeoCrossLink {
  href: string;
  eyebrow: string;
  title: string;
  description: string;
}

export interface SeoPageConfig {
  path: `/${string}`;
  breadcrumbLabel: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  appName: string;
  eyebrow: string;
  headlineStart: string;
  headlineAccent: string;
  headlineEnd?: string;
  subtitle: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  trustStats: string[];
  previewModes: SeoPreviewMode[];
  featuresEyebrow: string;
  featuresTitle: string;
  featuresAccent: string;
  features: SeoFeatureItem[];
  stepsEyebrow: string;
  stepsTitle: string;
  steps: SeoStepItem[];
  faqs: SeoFaqItem[];
  ctaEyebrow: string;
  ctaTitle: string;
  ctaAccent: string;
  ctaBody: string;
  relatedLinks: SeoCrossLink[];
}

export function buildSeoMetadata(config: SeoPageConfig): Metadata {
  const canonicalUrl = `${SITE_URL}${config.path}`;
  return {
    title: config.metaTitle,
    description: config.metaDescription,
    keywords: config.keywords,
    alternates: {
      canonical: config.path,
    },
    openGraph: {
      title: config.metaTitle,
      description: config.metaDescription,
      url: canonicalUrl,
      siteName: "Eternal Draft",
      type: "website",
      locale: "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title: config.metaTitle,
      description: config.metaDescription,
    },
  };
}

export function buildSeoJsonLd(config: SeoPageConfig) {
  const pageUrl = `${SITE_URL}${config.path}`;

  const softwareApp = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: config.appName,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    url: pageUrl,
    description: config.metaDescription,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
      description: "Free during Public Beta",
    },
    publisher: {
      "@type": "Organization",
      name: "Eternal Draft",
      url: SITE_URL,
    },
  };

  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: config.faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  const breadcrumbList = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: config.breadcrumbLabel,
        item: pageUrl,
      },
    ],
  };

  return { softwareApp, faqPage, breadcrumbList };
}
