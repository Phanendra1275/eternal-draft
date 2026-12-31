"use client";

import React from "react";
import { FloatingNavPill } from "@/components/FloatingNavPill";

export type NavTabId =
  | "home"
  | "autotrim"
  | "templates"
  | "pricing"
  | "creators"
  | "terms"
  | "privacy"
  | "changelog";

interface MarketingNavbarProps {
  active?: NavTabId;
}

export const MarketingNavbar: React.FC<MarketingNavbarProps> = ({ active }) => {
  return <FloatingNavPill active={active === "pricing" ? "pricing" : "captioner"} />;
};
