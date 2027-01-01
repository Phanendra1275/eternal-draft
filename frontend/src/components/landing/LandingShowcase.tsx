"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Pause, Play, PlayCircle, SlidersHorizontal, Zap } from "lucide-react";
import { TXTFX_PRESETS } from "@/templates/txtfx/types";
import { PhoneMockupPlayer } from "@/components/landing/PhoneMockupPlayer";

interface LangSample {
  id: string;
  label: string;
  nativeLabel: string;
  romanLabel: string;
  nativeWords: string[];
  romanWords: string[];
}

const LANGUAGE_SAMPLES: LangSample[] = [
  { id: "telugu", label: "Telugu", nativeLabel: "తెలుగు", romanLabel: "Telugish", nativeWords: ["ఈరోజు", "మనం", "సూపర్", "వీడియో", "చేద్దాం!"], romanWords: ["Eroju", "manam", "super", "video", "cheddam!"] },
  { id: "hindi", label: "Hindi", nativeLabel: "हिन्दी", romanLabel: "Hinglish", nativeWords: ["आज", "वीडियो", "एडिट", "करना", "है", "भाई!"], romanWords: ["Aaj", "video", "edit", "karna", "hai", "bhai!"] },
  { id: "english", label: "English", nativeLabel: "English", romanLabel: "English", nativeWords: ["Word-timed", "captions", "built", "for", "creators."], romanWords: ["Word-timed", "captions", "built", "for", "creators."] },
  { id: "tamil", label: "Tamil", nativeLabel: "தமிழ்", romanLabel: "Tanglish", nativeWords: ["இன்னைக்கு", "நம்ம", "செம்ம", "வீடியோ", "பார்க்கலாம்!"], romanWords: ["Innaiku", "namma", "semma", "video", "paarkalam!"] },
  { id: "malayalam", label: "Malayalam", nativeLabel: "മലയാളം", romanLabel: "Manglish", nativeWords: ["ഇന്ന്", "നമ്മൾ", "അടിപൊളി", "എഡിറ്റ്", "ചെയ്യും!"], romanWords: ["Innu", "nammal", "adipoli", "edit", "cheyyum!"] },
  { id: "kannada", label: "Kannada", nativeLabel: "ಕನ್ನಡ", romanLabel: "Kannadish", nativeWords: ["ಇವತ್ತು", "ನಾವು", "ಸೂಪರ್", "ರೀಲ್", "ಮಾಡೋಣ!"], romanWords: ["Ivattu", "naavu", "super", "reel", "madona!"] },
  { id: "marathi", label: "Marathi", nativeLabel: "मराठी", romanLabel: "Marathish", nativeWords: ["आज", "आपण", "कडक", "रील", "बनवूया!"], romanWords: ["Aaj", "aapan", "kadak", "reel", "banvuya!"] },
  { id: "gujarati", label: "Gujarati", nativeLabel: "ગુજરાતી", romanLabel: "Gujaratish", nativeWords: ["આજે", "આપણે", "જોરદાર", "વીડિયો", "બનાવીશું!"], romanWords: ["Aaje", "aapde", "jordar", "video", "banavshu!"] },
  { id: "bengali", label: "Bengali", nativeLabel: "বাংলা", romanLabel: "Bengalish", nativeWords: ["আজকে", "আমরা", "দারুণ", "ভিডিও", "বানাবো!"], romanWords: ["Aajke", "amra", "darun", "video", "banabo!"] },
  { id: "punjabi", label: "Punjabi", nativeLabel: "ਪੰਜਾਬੀ", romanLabel: "Punjabish", nativeWords: ["ਅੱਜ", "ਅਸੀਂ", "ਘੈਂਟ", "ਰੀਲ", "ਬਣਾਵਾਂਗੇ!"], romanWords: ["Ajj", "assi", "ghaint", "reel", "banavange!"] },
  { id: "urdu", label: "Urdu", nativeLabel: "اردو", romanLabel: "Roman Urdu", nativeWords: ["آج", "ہم", "بہترین", "ویڈیو", "بنائیں گے!"], romanWords: ["Aaj", "hum", "behtareen", "video", "banayenge!"] },
  { id: "odia", label: "Odia", nativeLabel: "ଓଡ଼ିଆ", romanLabel: "Odish", nativeWords: ["ଆଜି", "ଆମେ", "ବଢ଼ିଆ", "ଭିଡିଓ", "କରିବା!"], romanWords: ["Aji", "aame", "badhia", "video", "kariba!"] },
  { id: "assamese", label: "Assamese", nativeLabel: "অসমীয়া", romanLabel: "Assamese", nativeWords: ["আজি", "আমি", "ধুনীয়া", "ভিডিঅ’", "বনাম!"], romanWords: ["Aji", "ami", "dhuniya", "video", "bonam!"] },
  { id: "nepali", label: "Nepali", nativeLabel: "नेपाली", romanLabel: "Roman Nepali", nativeWords: ["आज", "हामी", "दामी", "भिडियो", "बनाउँछौं!"], romanWords: ["Aaja", "hami", "dami", "video", "banaunchhau!"] },
  { id: "sindhi", label: "Sindhi", nativeLabel: "سنڌي", romanLabel: "Roman Sindhi", nativeWords: ["اڄ", "اسان", "بهترين", "وڊيو", "ٺاهينداسين!"], romanWords: ["Aaj", "asaan", "behtareen", "video", "thahindaseen!"] },
  { id: "kashmiri", label: "Kashmiri", nativeLabel: "کٲشُر", romanLabel: "Roman Kashmiri", nativeWords: ["از", "بناوو", "اسہ", "اصٕل", "ویڈیو!"], romanWords: ["Az", "banaavo", "asi", "asal", "video!"] },
  { id: "arabic", label: "Arabic", nativeLabel: "العربية", romanLabel: "Arabizi", nativeWords: ["ترجمة", "فيديو", "احترافية", "بثوانٍ."], romanWords: ["Tarjama", "video", "ihtirafiya", "bithawan."] },
  { id: "persian", label: "Persian", nativeLabel: "فارسی", romanLabel: "Finglish", nativeWords: ["زیرنویس", "حرفه‌ای", "برای", "ویدیوها."], romanWords: ["Zirnevis", "herfei", "baraye", "videoha."] },
  { id: "malay", label: "Malay", nativeLabel: "Bahasa", romanLabel: "Bahasa", nativeWords: ["Sari", "kata", "tepat", "untuk", "pencipta."], romanWords: ["Sari", "kata", "tepat", "untuk", "pencipta."] },
  { id: "spanish", label: "Spanish", nativeLabel: "Español", romanLabel: "Español", nativeWords: ["Subtítulos", "exactos", "para", "cada", "creador."], romanWords: ["Subtítulos", "exactos", "para", "cada", "creador."] },
];

export const LanguageShowcaseSection: React.FC = () => {
  const [selectedId, setSelectedId] = useState("telugu");
  const [scriptMode, setScriptMode] = useState<"native" | "roman">("roman");
  const [wordIdx, setWordIdx] = useState(0);

  const activeLang = LANGUAGE_SAMPLES.find((l) => l.id === selectedId) || LANGUAGE_SAMPLES[0];
  const words = scriptMode === "native" ? activeLang.nativeWords : activeLang.romanWords;

  useEffect(() => {
    setWordIdx(0);
    const timer = setInterval(() => {
      setWordIdx((prev) => (prev + 1) % words.length);
    }, 650);
    return () => clearInterval(timer);
  }, [activeLang.id, scriptMode, words.length]);

  const activeWord = words[wordIdx % words.length] || "";
  const badgeText =
    scriptMode === "native"
      ? `${activeLang.label} · ${activeLang.nativeLabel}`
      : `${activeLang.romanLabel} · ${activeLang.nativeLabel}`;

  return (
    <section id="languages" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-[#71717A]">
            SEE IT IN YOUR LANGUAGE
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.035em] text-slate-900 dark:text-white leading-[1.08]">
              Select your{" "}
              <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">Language</span>
            </h2>

            {/* Apple Sliding Segmented Script Switcher (Native | Roman) */}
            <div className="relative inline-flex rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] p-1 self-start shadow-xs dark:shadow-none">
              <span
                aria-hidden="true"
                style={{
                  transform: scriptMode === "native" ? "translateX(0%)" : "translateX(100%)",
                  transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="absolute left-1 top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-[#0369A1] dark:bg-[#49B0EA] shadow-sm pointer-events-none"
              />
              <button
                type="button"
                onClick={() => setScriptMode("native")}
                className={`relative z-10 w-20 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  scriptMode === "native" ? "text-white dark:text-[#050505]" : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                Native
              </button>
              <button
                type="button"
                onClick={() => setScriptMode("roman")}
                className={`relative z-10 w-20 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  scriptMode === "roman" ? "text-white dark:text-[#050505]" : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                Roman
              </button>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
            Pick any language and switch between <span className="text-[#0369A1] dark:text-[#49B0EA] font-medium">Native</span>{" "}
            script and <span className="text-[#0369A1] dark:text-[#49B0EA] font-medium">Romanized</span> (Telugish, Hinglish, Tanglish).
          </p>

          {/* 20-Language Interactive Pill Grid (4 x 5) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LANGUAGE_SAMPLES.map((lang) => {
              const active = lang.id === selectedId;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setSelectedId(lang.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-1.5 border transition cursor-pointer ${
                    active
                      ? "bg-[#0369A1] text-white border-[#0369A1] dark:bg-[#49B0EA] dark:text-[#05080F] dark:border-[#49B0EA] font-bold shadow-xs"
                      : "bg-white dark:bg-[#111315]/80 text-slate-800 dark:text-zinc-200 border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25 hover:bg-slate-50 dark:hover:bg-[#16191C]"
                  }`}
                >
                  <span className="truncate">{lang.label}</span>
                  <span className={`text-[10px] truncate ${active ? "text-white/80 dark:text-[#050505]/75" : "text-slate-500 dark:text-zinc-500"}`}>
                    {scriptMode === "native" ? lang.nativeLabel : lang.romanLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-medium text-[#0369A1] dark:text-[#49B0EA]">
            + 62 more languages in Studio (82 languages total)
          </div>
        </div>

        {/* Right Column: 3D iPhone Pro Hardware Mockup */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <PhoneMockupPlayer
            videoSrc="/showcase/demo-reel.mp4"
            activeWord={activeWord}
            wordKey={`${activeLang.id}-${scriptMode}-${wordIdx}`}
            languageBadge={badgeText}
          />
          <p className="mt-4 text-[11px] text-slate-500 dark:text-zinc-500 text-center">
            Instant switching between Native script and natural Romanized spelling.
          </p>
        </div>
      </div>
    </section>
  );
};

const WORKFLOW_CARDS = [
  { tag: "TELUGU TECH", title: "Gadget Reviews & Unboxings", stat: "Telugish + English loanwords" },
  { tag: "HINGLISH PODCASTS", title: "Long-Form Clips & Shorts", stat: "Auto-Trim removes dead air" },
  { tag: "LYRICAL EDITS", title: "Word-Timed Caption Reels", stat: "Millisecond word sync" },
  { tag: "DAILY VLOGS", title: "Creator Storytelling", stat: "22 TXTFX animated styles" },
  { tag: "FINANCE REELS", title: "Crisp 4K Explainers", stat: "BT.709 color-accurate export" },
  { tag: "COMEDY SHORTS", title: "Fast-Paced Punchlines", stat: "Word-by-word pop & glow" },
];

export const CreatorMarqueeSection: React.FC = () => {
  const [paused, setPaused] = useState(false);

  return (
    <section className="py-16 border-t border-slate-200 dark:border-white/5 overflow-hidden">
      <style>{`
        @keyframes edMarqueeScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .ed-marquee-track {
          display: flex;
          width: max-content;
          animation: edMarqueeScroll 32s linear infinite;
        }
        .ed-marquee-track:hover,
        .ed-marquee-paused {
          animation-play-state: paused;
        }
      `}</style>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-[#71717A] mb-1.5">
            CREATOR WORKFLOWS
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white">
            Powering workflows for{" "}
            <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">
              Desi Creators &amp; Editors
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="self-start sm:self-auto px-4 py-2 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] hover:bg-slate-50 dark:hover:bg-[#16191C] text-xs font-medium text-slate-700 dark:text-zinc-300 inline-flex items-center gap-2 transition cursor-pointer"
        >
          {paused ? <Play className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA]" /> : <Pause className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA]" />}
          <span>{paused ? "Resume carousel" : "Pause carousel"}</span>
        </button>
      </div>

      <div className="relative">
        <div className={`ed-marquee-track gap-4 px-4 ${paused ? "ed-marquee-paused" : ""}`}>
          {[...WORKFLOW_CARDS, ...WORKFLOW_CARDS].map((card, idx) => (
            <div
              key={`${card.tag}-${idx}`}
              className="w-[280px] shrink-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#111315]/80 backdrop-blur-xl p-5 space-y-3 shadow-xs dark:shadow-none"
            >
              <span className="font-mono-label text-[10px] uppercase tracking-[0.12em] text-[#0369A1] dark:text-[#49B0EA]">
                {card.tag}
              </span>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{card.title}</div>
              <div className="text-xs text-slate-600 dark:text-zinc-400">{card.stat}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const TemplatesShowcaseSection: React.FC = () => {
  const [showAll, setShowAll] = useState(false);
  const displayedPresets = showAll ? TXTFX_PRESETS : TXTFX_PRESETS.slice(0, 8);

  return (
    <section id="templates" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 border-t border-slate-200 dark:border-white/5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl space-y-3">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-[#71717A]">
            TEMPLATES
          </div>
          <h2 className="text-4xl sm:text-5xl font-bold tracking-[-0.035em] text-slate-900 dark:text-white leading-[1.08]">
            All your Favourite{" "}
            <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">Templates</span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
            22 <strong className="text-slate-900 dark:text-white font-semibold">TXTFX templates</strong>,
            fully customizable across 82 languages — all unlocked free in Public Beta.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="self-start md:self-auto px-5 py-2.5 rounded-full border border-slate-300 dark:border-white/15 bg-white dark:bg-[#111315] hover:bg-slate-50 dark:hover:bg-[#16191C] text-xs font-semibold text-slate-800 dark:text-zinc-200 transition shrink-0 cursor-pointer shadow-xs dark:shadow-none"
        >
          {showAll ? "Show top 8 ↑" : `Browse all ${TXTFX_PRESETS.length} TXTFX styles →`}
        </button>
      </div>

      {/* TXTFX Animated Cards (card chrome adapts to theme; inner preview stage stays black for white/glowing GIFs) */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {displayedPresets.map((tpl) => (
          <Link
            key={tpl.id}
            href="/projects"
            className="group rounded-2xl border border-slate-200 dark:border-white/10 hover:border-[#0284C7]/60 dark:hover:border-[#49B0EA]/50 bg-white dark:bg-black p-4 flex flex-col justify-between gap-3 text-left transition shadow-xs dark:shadow-none"
          >
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{tpl.name}</span>
              <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-sky-600/10 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] font-mono-label text-[8px] sm:text-[9px] font-bold shrink-0">
                Custom
              </span>
            </div>

            <div className="w-full aspect-video overflow-hidden bg-black flex items-center justify-center rounded-lg border border-slate-900/10 dark:border-transparent">
              <img
                src={tpl.gifUrl}
                alt={tpl.name}
                className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                loading="lazy"
              />
            </div>

            <div className="font-mono-label text-[10px] text-slate-500 dark:text-zinc-400 truncate">
              All Telugu &amp; Google Fonts · Custom Hex · Glow Control
            </div>
          </Link>
        ))}
      </div>

      {/* High-Impact Accuracy Stat Banner */}
      <div className="mt-10 rounded-[24px] border border-sky-600/25 dark:border-[#49B0EA]/25 bg-white/95 dark:bg-[#111315]/85 backdrop-blur-xl p-6 sm:p-8 text-center space-y-4 shadow-sm dark:shadow-none">
        <div className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Up to <span className="text-[#0369A1] dark:text-[#49B0EA]">97%+ Accuracy</span> in major Desi languages &amp;
          Romanized scripts
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {[
            "Telugu & Telugish",
            "Hindi & Hinglish",
            "Tamil & Tanglish",
            "English Loanword Preservation",
          ].map((pill) => (
            <span
              key={pill}
              className="px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              {pill}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};

export const ZeroPluginExportSection: React.FC = () => {
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 border-t border-slate-200 dark:border-white/5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-[#71717A]">
            BROWSER-NATIVE RENDER ENGINE
          </div>
          <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.035em] text-slate-900 dark:text-white leading-[1.08]">
            Export in 4K MP4, SRT, or{" "}
            <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">
              Transparent Overlay
            </span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
            No bulky plugins to install. Render razor-sharp <code className="text-slate-900 dark:text-zinc-200">1080p</code>,{" "}
            <code className="text-slate-900 dark:text-zinc-200">2K</code>, or <code className="text-slate-900 dark:text-zinc-200">4K</code>{" "}
            BT.709 video straight from your browser, or grab <code className="text-slate-900 dark:text-zinc-200">.SRT</code>{" "}
            / <code className="text-slate-900 dark:text-zinc-200">.VTT</code> files and transparent/green-screen caption
            overlays for any desktop editor.
          </p>
          <div className="pt-2">
            <Link
              href="/projects"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#050505] font-bold text-xs transition shadow-sm"
            >
              Open Studio →
            </Link>
          </div>
        </div>

        {/* Visual Track Stack Diagram */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] p-6 space-y-4 shadow-sm dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-white/[0.06]">
            <span className="font-mono-label text-[10px] uppercase tracking-[0.12em] text-slate-600 dark:text-zinc-400">
              BT.709 TRANSPARENT OVERLAY PIPELINE
            </span>
            <div className="flex items-center gap-1.5">
              {["1080p", "2K", "4K", ".SRT"].map((b) => (
                <span
                  key={b}
                  className="px-2 py-0.5 rounded-md bg-sky-600/10 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] font-mono-label text-[10px] font-bold"
                >
                  {b}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <span className="w-8 font-mono text-[10px] font-semibold text-[#0369A1] dark:text-[#49B0EA]">CC</span>
              <div className="flex-1 h-8 rounded-lg border border-sky-600/40 bg-sky-600/10 dark:border-[#49B0EA]/50 dark:bg-[#49B0EA]/15 flex items-center px-3 justify-between">
                <span className="text-[11px] font-semibold text-[#0369A1] dark:text-[#49B0EA]">
                  TXTFX Alpha Caption Layer
                </span>
                <span className="font-mono text-[10px] text-slate-600 dark:text-zinc-300">yuva420p</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-8 font-mono text-[10px] text-slate-500 dark:text-zinc-400">V1</span>
              <div className="flex-1 h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] flex items-center px-3 justify-between">
                <span className="text-[11px] text-slate-700 dark:text-zinc-300">Original Untouched Video</span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-zinc-500">60fps · Lanczos</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-8 font-mono text-[10px] text-slate-500 dark:text-zinc-400">A1</span>
              <div className="flex-1 h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] flex items-center gap-1 px-3 overflow-hidden">
                {Array.from({ length: 42 }).map((_, i) => (
                  <span
                    key={i}
                    style={{ height: `${25 + Math.abs(Math.sin(i * 0.7)) * 65}%` }}
                    className="flex-1 bg-[#0284C7]/70 dark:bg-[#49B0EA]/70 rounded-full"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const AutoTrimSection: React.FC = () => {
  const [viewMode, setViewMode] = useState<"raw" | "clean">("clean");

  return (
    <section id="autotrim" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 border-t border-slate-200 dark:border-white/5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-5 space-y-5">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-[#71717A]">
            AI AUTO TRIM
          </div>
          <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.035em] text-slate-900 dark:text-white leading-[1.08]">
            It cuts the dead air. Keeps the{" "}
            <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">best take.</span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
            Upload a talking reel, vlog, or podcast clip. Eternal Draft automatically detects
            silences via FFmpeg and strips filler words (<code className="text-slate-900 dark:text-zinc-200">um</code>,{" "}
            <code className="text-slate-900 dark:text-zinc-200">uh</code>, <code className="text-slate-900 dark:text-zinc-200">matlab</code>)
            and repeated takes — with 1-click restore anytime.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {(
              [
                { label: "Works in Seconds", icon: Zap },
                { label: "Realtime Playback", icon: PlayCircle },
                { label: "Studio Quality", icon: SlidersHorizontal },
              ] as const
            ).map(({ label, icon: Icon }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] text-xs font-medium text-slate-700 dark:text-zinc-200 shadow-xs dark:shadow-none"
              >
                <Icon className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA]" />
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* Interactive Raw vs AI Enhanced & Trimmed Toggle Card */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] p-6 space-y-6 shadow-sm dark:shadow-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#08090A] p-1">
              <button
                type="button"
                onClick={() => setViewMode("raw")}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  viewMode === "raw"
                    ? "bg-slate-900 text-white dark:bg-white dark:text-[#050505]"
                    : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                Raw Take
              </button>
              <button
                type="button"
                onClick={() => setViewMode("clean")}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  viewMode === "clean"
                    ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#050505]"
                    : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                Auto-Trimmed
              </button>
            </div>

            <div className="font-mono text-xs font-bold">
              {viewMode === "raw" ? (
                <span className="text-slate-600 dark:text-zinc-400">4:12 · Silences &amp; Fillers</span>
              ) : (
                <span className="text-[#0369A1] dark:text-[#49B0EA]">2:47 · Clean &amp; Tight</span>
              )}
            </div>
          </div>

          {viewMode === "raw" ? (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 h-16">
                <div className="h-full w-[22%] rounded-lg border border-slate-300 dark:border-zinc-600/50 bg-slate-200/70 dark:bg-zinc-700/20" />
                <div className="h-full w-[10%] rounded-lg border border-red-500/45 cut-hatch" title="Silence" />
                <div className="h-full w-[26%] rounded-lg border border-slate-300 dark:border-zinc-600/50 bg-slate-200/70 dark:bg-zinc-700/20" />
                <div className="h-full w-[12%] rounded-lg border border-red-500/45 cut-hatch" title="Filler word" />
                <div className="h-full w-[14%] rounded-lg border border-slate-300 dark:border-zinc-600/50 bg-slate-200/70 dark:bg-zinc-700/20" />
                <div className="h-full flex-1 rounded-lg border border-red-500/45 cut-hatch" title="Repeated take" />
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Example timeline with dead air, &ldquo;um/uh/matlab&rdquo; stumbles, and false starts flagged for removal.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 h-16 w-[72%]">
                <div className="h-full w-[28%] rounded-lg border border-sky-600/40 bg-sky-600/12 dark:border-[#49B0EA]/50 dark:bg-[#49B0EA]/20 flex items-center justify-center text-[10px] font-mono font-semibold text-[#0369A1] dark:text-[#49B0EA]">
                  TAKE 1
                </div>
                <div className="h-full w-[36%] rounded-lg border border-sky-600/40 bg-sky-600/12 dark:border-[#49B0EA]/50 dark:bg-[#49B0EA]/20 flex items-center justify-center text-[10px] font-mono font-semibold text-[#0369A1] dark:text-[#49B0EA]">
                  TAKE 2
                </div>
                <div className="h-full flex-1 rounded-lg border border-sky-600/40 bg-sky-600/12 dark:border-[#49B0EA]/50 dark:bg-[#49B0EA]/20 flex items-center justify-center text-[10px] font-mono font-semibold text-[#0369A1] dark:text-[#49B0EA]">
                  OUTRO
                </div>
              </div>
              <p className="text-xs text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA]" />
                Example result: 1m 25s of dead air &amp; bad takes removed — 1-click restore anytime.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
