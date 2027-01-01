import type { Metadata, Viewport } from "next";
import {
  Akaya_Telivigala,
  Anek_Telugu,
  Chathura,
  Dhurjati,
  Gidugu,
  Gurajada,
  Hind_Guntur,
  Lakki_Reddy,
  Mallanna,
  Mandali,
  Noto_Sans_Telugu,
  Noto_Serif_Telugu,
  NTR,
  Peddana,
  Plus_Jakarta_Sans,
  Ponnala,
  Poppins,
  Ramabhadra,
  Ramaraja,
  Ravi_Prakash,
  Sree_Krushnadevaraya,
  Suranna,
  Suravaram,
  Tenali_Ramakrishna,
  Timmana,
  Tiro_Telugu,
} from "next/font/google";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SupportChatbot } from "@/components/SupportChatbot";
import "./globals.css";

const notoSansTelugu = Noto_Sans_Telugu({
  subsets: ["telugu", "latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-telugu-noto-sans",
  display: "swap",
});
const anekTelugu = Anek_Telugu({
  subsets: ["telugu", "latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-telugu-anek",
  display: "swap",
});
const mandali = Mandali({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-mandali",
  display: "swap",
});
const ramabhadra = Ramabhadra({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-ramabhadra",
  display: "swap",
});
const ntr = NTR({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-ntr",
  display: "swap",
});
const tenaliRamakrishna = Tenali_Ramakrishna({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-tenali",
  display: "swap",
});
const hindGuntur = Hind_Guntur({
  subsets: ["telugu", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-telugu-hind-guntur",
  display: "swap",
});
const chathura = Chathura({
  subsets: ["telugu", "latin"],
  weight: ["400", "700", "800"],
  variable: "--font-telugu-chathura",
  display: "swap",
});
const notoSerifTelugu = Noto_Serif_Telugu({
  subsets: ["telugu", "latin"],
  weight: ["400", "600", "700", "900"],
  variable: "--font-telugu-noto-serif",
  display: "swap",
});
const tiroTelugu = Tiro_Telugu({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-tiro",
  display: "swap",
});
const suranna = Suranna({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-suranna",
  display: "swap",
});
const peddana = Peddana({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-peddana",
  display: "swap",
});
const gidugu = Gidugu({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-gidugu",
  display: "swap",
});
const ramaraja = Ramaraja({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-ramaraja",
  display: "swap",
});
const timmana = Timmana({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-timmana",
  display: "swap",
});
const sreeKrushnadevaraya = Sree_Krushnadevaraya({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-sree",
  display: "swap",
});
const gurajada = Gurajada({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-gurajada",
  display: "swap",
});
const lakkiReddy = Lakki_Reddy({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-lakki",
  display: "swap",
});
const mallanna = Mallanna({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-mallanna",
  display: "swap",
});
const dhurjati = Dhurjati({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-dhurjati",
  display: "swap",
});
const raviPrakash = Ravi_Prakash({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-ravi",
  display: "swap",
});
const suravaram = Suravaram({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-suravaram",
  display: "swap",
});
const ponnala = Ponnala({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-ponnala",
  display: "swap",
});
const akayaTelivigala = Akaya_Telivigala({
  subsets: ["telugu", "latin"],
  weight: "400",
  variable: "--font-telugu-akaya",
  display: "swap",
});
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-poppins",
  display: "swap",
});
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

const teluguFontVars = [
  poppins.variable,
  plusJakartaSans.variable,
  notoSansTelugu.variable,
  anekTelugu.variable,
  mandali.variable,
  ramabhadra.variable,
  ntr.variable,
  tenaliRamakrishna.variable,
  hindGuntur.variable,
  chathura.variable,
  notoSerifTelugu.variable,
  tiroTelugu.variable,
  suranna.variable,
  peddana.variable,
  gidugu.variable,
  ramaraja.variable,
  timmana.variable,
  sreeKrushnadevaraya.variable,
  gurajada.variable,
  lakkiReddy.variable,
  mallanna.variable,
  dhurjati.variable,
  raviPrakash.variable,
  suravaram.variable,
  ponnala.variable,
  akayaTelivigala.variable,
].join(" ");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://eternal-draft.vercel.app").replace(
  /\/$/,
  ""
);
const SITE_TITLE = "Eternal Draft: Hinglish, Telugish & Tamil AI Captions | 82 Languages";
const SITE_DESCRIPTION =
  "Eternal Draft generates word-timed Hinglish, Telugish, Tanglish, Kannadish & Manglish captions with 22 TXTFX templates, AI Auto-Trim, and 4K exports. Free in Public Beta.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Eternal Draft",
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: [
    "Eternal Draft",
    "eternalDraft",
    "Eternal Draft captions",
    "eternal-draft",
    "AI video captions",
    "Telugu captions",
    "Hinglish captions",
    "Tanglish captions",
    "Kannadish captions",
    "Manglish captions",
    "AI Auto-Trim",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/eternal-draft-icon.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/eternal-draft-icon.png",
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: "Eternal Draft",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  verification: {
    google:
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
      "sMZw4pBXgSj0RPdMTLsmWP5SyqRQ-DRBWjomu31pgtk",
  },
};

const themeInitScript = `
(function() {
  try {
    localStorage.removeItem("eternalcut-theme");
    var t = localStorage.getItem("eternaldraft-theme");
    var root = document.documentElement;
    if (t === "light") {
      root.classList.remove("dark");
      root.setAttribute("data-theme", "light");
      root.style.colorScheme = "light";
    } else {
      root.classList.add("dark");
      root.setAttribute("data-theme", "dark");
      root.style.colorScheme = "dark";
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${teluguFontVars}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,600;1,700;1,800&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600;700;800&family=Inter:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,700;1,800;1,900&family=Lato:ital,wght@0,700;0,900;1,700;1,900&family=Archivo+Black&family=Fredoka:wght@600;700&family=Poppins:wght@500;600;700;800;900&family=Montserrat:ital,wght@0,600;0,700;0,800;0,900;1,700;1,800;1,900&family=Bebas+Neue&family=Oswald:wght@500;600;700&family=Anton&family=Cinzel:wght@600;700;800;900&family=Syne:wght@600;700;800&family=Space+Grotesk:wght@500;600;700&family=Pacifico&family=Yellowtail&family=Pinyon+Script&family=Alex+Brush&family=Great+Vibes&family=Caveat:wght@600;700&family=Playfair+Display:ital,wght@0,600;0,700;0,800;0,900;1,600;1,700;1,900&family=Sirivennela&family=Noto+Sans+Tamil:wght@600;700;800&family=Noto+Sans+Kannada:wght@600;700;800&family=Noto+Sans+Malayalam:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-[#0369A1] selection:text-white dark:selection:bg-[#49B0EA] dark:selection:text-[#05080F]" suppressHydrationWarning>
        <ThemeProvider>
          {children}
          <SupportChatbot />
        </ThemeProvider>
      </body>
    </html>
  );
}
