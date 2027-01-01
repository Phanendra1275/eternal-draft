import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { safeNext } from "@/lib/safeNext";

export const metadata: Metadata = {
  title: "Sign in — Eternal Draft",
  description:
    "Sign in to Eternal Draft to access your saved caption projects, 82-language studio, and watermark-free exports up to 4K.",
  alternates: { canonical: "/login" },
  openGraph: {
    title: "Sign in — Eternal Draft",
    url: "https://eternal-draft.vercel.app/login",
    siteName: "Eternal Draft",
    type: "website",
  },
};

const LINK_ERROR =
  "That link has already been used or has expired. If you were confirming your email, try signing in below. To reset your password, request a new link.";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next, error, confirmed } = await searchParams;
  return (
    <AuthForm
      mode="login"
      next={safeNext(next)}
      initialError={error === "link" ? LINK_ERROR : undefined}
      initialNotice={confirmed ? "Your email is confirmed. Sign in to continue." : undefined}
    />
  );
}
