import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Choose a new password — Eternal Draft" };

export default function ResetPasswordPage() {
  return <AuthForm mode="reset" />;
}
