import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { safeNext } from "@/lib/safeNext";

export const metadata: Metadata = { title: "Sign in — Eternal Draft" };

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
