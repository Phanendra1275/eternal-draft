"use client";

import React, { useEffect, useState } from "react";
import { Check, Flag, X } from "lucide-react";

interface WorkspaceFeedbackModalProps {
  open: boolean;
  contextLabel?: string;
  onClose: () => void;
}

export const WorkspaceFeedbackModal: React.FC<WorkspaceFeedbackModalProps> = ({
  open,
  contextLabel,
  onClose,
}) => {
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    try {
      const existingRaw = localStorage.getItem("eternaldraft:feedback");
      const existing = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
      existing.unshift({
        message: message.trim(),
        email: email.trim() || null,
        context: contextLabel || "app",
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem("eternaldraft:feedback", JSON.stringify(existing.slice(0, 50)));
    } catch {
      // Ignore storage quota issues
    }
    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setMessage("");
      setEmail("");
      onClose();
    }, 1100);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111315] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Flag className="w-4 h-4 text-[#49B0EA]" />
            <span>Send feedback</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 flex items-center justify-center"
            aria-label="Close feedback modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 flex flex-col items-center gap-2.5 text-center">
            <div className="w-11 h-11 rounded-full bg-[#49B0EA]/15 border border-[#49B0EA]/35 text-[#49B0EA] flex items-center justify-center">
              <Check className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-white">Feedback saved</p>
            <p className="text-xs text-zinc-400">Thanks for helping improve Eternal Draft.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {contextLabel && (
              <div className="text-[11px] font-mono text-zinc-500">
                Context: <span className="text-zinc-300">{contextLabel}</span>
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono-label uppercase tracking-wider text-zinc-400">
                What happened or what should we improve?
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                required
                placeholder="Share a bug, caption issue, or feature idea..."
                className="w-full rounded-xl border border-white/10 bg-[#08090A] px-3 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#49B0EA] resize-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono-label uppercase tracking-wider text-zinc-400">
                Email (optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-9 rounded-xl border border-white/10 bg-[#08090A] px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#49B0EA]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full border border-white/10 bg-[#16191C] hover:bg-white/10 text-xs font-medium text-zinc-300 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#49B0EA] hover:bg-[#87D2FA] text-[#05080F] text-xs font-bold transition"
              >
                Submit
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
