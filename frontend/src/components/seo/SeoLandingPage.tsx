import React from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { MarketingNavbar } from "@/components/MarketingNavbar";
import { Footer } from "@/components/Footer";
import { SeoPhonePreview } from "@/components/seo/SeoPhonePreview";
import { buildSeoJsonLd, type SeoCrossLink, type SeoPageConfig } from "@/components/seo/types";

const SIBLING_SEO_LINKS: SeoCrossLink[] = [
  {
    href: "/telugu-captions",
    eyebrow: "TELUGU",
    title: "Telugu & Telugish Captions",
    description: "24 preloaded Telugu Google Fonts plus native తెలుగు and Telugish switching.",
  },
  {
    href: "/hindi-hinglish-captions",
    eyebrow: "HINDI",
    title: "Hindi & Hinglish Captions",
    description: "Devanagari and contextual Romanized Hinglish built for code-switched Reels.",
  },
  {
    href: "/tanglish-captions",
    eyebrow: "TAMIL",
    title: "Tanglish & Tamil Captions",
    description: "Conversational Tanglish and clean Unicode தமிழ் captions with loanwords intact.",
  },
  {
    href: "/kannadish-captions",
    eyebrow: "KANNADA",
    title: "Kannadish & Kannada Captions",
    description: "Natural spoken Kannadish and Unicode ಕನ್ನಡ with ottakshara clearance.",
  },
  {
    href: "/manglish-captions",
    eyebrow: "MALAYALAM",
    title: "Manglish & Malayalam Captions",
    description: "Creator-style Manglish and Unicode മലയാളം with chillu/vowel-sign clearance.",
  },
  {
    href: "/reels-auto-trim",
    eyebrow: "WORKFLOW",
    title: "AI Auto-Trim for Reels",
    description: "Cut dead air, filler words, and repeated takes with one-click restore.",
  },
];

interface SeoLandingPageProps {
  config: SeoPageConfig;
  showcase?: React.ReactNode;
}

export const SeoLandingPage: React.FC<SeoLandingPageProps> = ({ config, showcase }) => {
  const { softwareApp, faqPage, breadcrumbList } = buildSeoJsonLd(config);
  const siblingLinks = SIBLING_SEO_LINKS.filter((link) => link.href !== config.path);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApp) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqPage) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbList) }}
      />

      <MarketingNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 sm:pt-32 pb-8 space-y-20 sm:space-y-28">
        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400"
            >
              <Link href="/" className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition">
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-slate-700 dark:text-zinc-200">{config.breadcrumbLabel}</span>
            </nav>

            <div className="inline-flex items-center gap-2 rounded-full border border-[#0284C7]/25 dark:border-[#38BDF8]/30 bg-[#0284C7]/8 dark:bg-[#38BDF8]/10 px-3.5 py-1.5 font-mono-label text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0369A1] dark:text-[#38BDF8]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>{config.eyebrow}</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-[-0.035em] leading-[1.06] text-slate-900 dark:text-white">
              {config.headlineStart}{" "}
              <span className="font-serif-italic font-normal text-[#0284C7] dark:text-[#38BDF8]">
                {config.headlineAccent}
              </span>
              {config.headlineEnd ? ` ${config.headlineEnd}` : ""}
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-slate-600 dark:text-zinc-400 max-w-xl">
              {config.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={config.primaryCtaHref}
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] shadow-sm transition"
              >
                <span>{config.primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href={config.secondaryCtaHref}
                className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.03] text-slate-800 dark:text-zinc-200 hover:border-[#0284C7]/50 dark:hover:border-[#38BDF8]/50 transition"
              >
                {config.secondaryCtaLabel}
              </Link>
            </div>

            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-slate-600 dark:text-zinc-400">
              {config.trustStats.map((stat) => (
                <li key={stat} className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8] shrink-0" />
                  <span>{stat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5">
            <SeoPhonePreview
              modes={config.previewModes}
              ariaLabel={`${config.breadcrumbLabel} live caption preview`}
            />
          </div>
        </section>

        {/* Capabilities Grid */}
        <section className="space-y-8">
          <div className="max-w-2xl space-y-3">
            <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
              {config.featuresEyebrow}
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white leading-[1.1]">
              {config.featuresTitle}{" "}
              <span className="font-serif-italic font-normal text-[#0284C7] dark:text-[#38BDF8]">
                {config.featuresAccent}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {config.features.map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-6 sm:p-7 space-y-2.5 shadow-sm dark:shadow-none"
              >
                <div className="font-mono-label text-[10px] uppercase tracking-[0.12em] text-[#0369A1] dark:text-[#38BDF8]">
                  {item.eyebrow}
                </div>
                <h3 className="text-lg font-bold tracking-[-0.02em] text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Route-Specific Interactive/Editorial Showcase */}
        {showcase}

        {/* 3-Step Workflow */}
        <section className="space-y-8">
          <div className="space-y-2">
            <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
              {config.stepsEyebrow}
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white">
              {config.stepsTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {config.steps.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-6 space-y-3 shadow-sm dark:shadow-none"
              >
                <div className="font-mono-label text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
                  {step.num}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ Section (Native <details> keeps all answers visible in SSR HTML) */}
        <section className="max-w-3xl space-y-6">
          <div className="space-y-2">
            <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
              FREQUENTLY ASKED
            </div>
            <h2 className="text-3xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white">
              Questions from{" "}
              <span className="font-serif-italic font-normal text-[#0284C7] dark:text-[#38BDF8]">
                creators.
              </span>
            </h2>
          </div>

          <div className="space-y-3">
            {config.faqs.map((item, idx) => (
              <details
                key={item.q}
                open={idx === 0}
                className="group rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] overflow-hidden shadow-sm dark:shadow-none"
              >
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none px-5 sm:px-6 py-4 text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  <span>{item.q}</span>
                  <ChevronDown className="w-4 h-4 shrink-0 text-slate-500 dark:text-zinc-400 transition-transform group-open:rotate-180" />
                </summary>
                <p className="px-5 sm:px-6 pb-5 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Internal Cross-Links */}
        <section className="space-y-5">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
            EXPLORE MORE WORKFLOWS
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {siblingLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 space-y-2 hover:border-[#0284C7]/50 dark:hover:border-[#38BDF8]/50 transition shadow-sm dark:shadow-none"
              >
                <div className="font-mono-label text-[10px] uppercase tracking-[0.12em] text-[#0369A1] dark:text-[#38BDF8]">
                  {link.eyebrow}
                </div>
                <div className="flex items-center justify-between gap-2 text-base font-bold text-slate-900 dark:text-white">
                  <span>{link.title}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-[#0284C7] dark:group-hover:text-[#38BDF8] group-hover:translate-x-0.5 transition" />
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                  {link.description}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Public Beta CTA Card */}
        <section className="rounded-3xl border border-[#0284C7]/25 dark:border-[#38BDF8]/25 bg-white dark:bg-[#111315] p-8 sm:p-12 text-center space-y-5 shadow-sm dark:shadow-none">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-[#0369A1] dark:text-[#38BDF8]">
            {config.ctaEyebrow}
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white max-w-2xl mx-auto leading-[1.1]">
            {config.ctaTitle}{" "}
            <span className="font-serif-italic font-normal text-[#0284C7] dark:text-[#38BDF8]">
              {config.ctaAccent}
            </span>
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400 max-w-xl mx-auto">
            {config.ctaBody}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-bold bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] transition"
            >
              <span>Start Free in Public Beta</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold border border-slate-300 dark:border-white/15 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/5 transition"
            >
              View Public Beta Access
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};
