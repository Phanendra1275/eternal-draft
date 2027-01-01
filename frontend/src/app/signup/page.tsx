import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { safeNext } from "@/lib/safeNext";

export const metadata: Metadata = {
  title: "Create account — Eternal Draft",
  description:
    "Create your free Eternal Draft account during Public Beta to generate word-timed captions across 82 languages with 22 TXTFX templates.",
  alternates: { canonical: "/signup" },
  openGraph: {
    title: "Create account — Eternal Draft",
    url: "https://eternal-draft.vercel.app/signup",
    siteName: "Eternal Draft",
    type: "website",
  },
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next } = await searchParams;
  return <AuthForm mode="signup" next={safeNext(next)} />;
}
