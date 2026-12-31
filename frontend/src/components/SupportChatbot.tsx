"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, MessageSquare, RotateCcw, Send, Sparkles, X } from "lucide-react";
import { sendSupportChat } from "@/lib/api";
import { SupportChatMessage } from "@/lib/types";

interface UiMessage extends SupportChatMessage {
  id: string;
  suggestions?: string[];
}

const STARTER_SUGGESTIONS = [
  "Compare all pricing plans",
  "What's in the Free plan?",
  "Which languages are supported?",
  "How long are projects saved?",
];

const WELCOME_MESSAGE: UiMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I'm **Draft Assistant**. Ask me anything about **Eternal Draft** — pricing plans, languages, templates, Auto-Trim, 4K exports, or project saving.",
  suggestions: STARTER_SUGGESTIONS,
};

function renderInlineFormatted(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+|\/(?:pricing|projects|login|signup|privacy|terms|changelog)\b)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={idx++} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={idx++}
          className="px-1 py-0.5 rounded bg-slate-200/80 dark:bg-white/10 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("http://") || token.startsWith("https://")) {
      nodes.push(
        <a
          key={idx++}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[#0369A1]/50 dark:decoration-[#49B0EA]/50 text-[#0369A1] dark:text-[#49B0EA] hover:opacity-80 break-all"
        >
          {token.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
        </a>
      );
    } else {
      nodes.push(
        <Link
          key={idx++}
          href={token}
          className="underline decoration-[#0369A1]/50 dark:decoration-[#49B0EA]/50 text-[#0369A1] dark:text-[#49B0EA] font-medium hover:opacity-80"
        >
          {token}
        </Link>
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function renderSafeMarkdown(content: string): React.ReactNode {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyBase: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`${keyBase}-ul`} className="list-disc pl-4 space-y-1 my-1">
        {listItems.map((item, i) => (
          <li key={i} className="leading-relaxed">
            {renderInlineFormatted(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`b-${idx}`);
      return;
    }
    if (/^[-*•]\s+/.test(line)) {
      listItems.push(line.replace(/^[-*•]\s+/, ""));
      return;
    }
    flushList(`p-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed my-1">
        {renderInlineFormatted(line)}
      </p>
    );
  });
  flushList("end");

  return <div className="space-y-0.5">{blocks}</div>;
}

export const SupportChatbot: React.FC = () => {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [dismissedHint, setDismissedHint] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isHiddenRoute =
    pathname.startsWith("/editor") || pathname.startsWith("/admin");

  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, open, sending]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (isHiddenRoute) return null;

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sending) return;
    const userMsg: UiMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    const historyPayload: SupportChatMessage[] = messages
      .filter((m) => m.id !== "welcome")
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);
    setDismissedHint(true);

    try {
      const res = await sendSupportChat({ message: text, history: historyPayload });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          suggestions: res.suggestions,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? `Sorry, I couldn't reach the assistant right now (${err.message}). You can check **/pricing** for all plans and details!`
              : "Sorry, I couldn't reach the assistant right now. Visit **/pricing** for plans and details!",
          suggestions: ["Compare all pricing plans", "What's in the Free plan?"],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setInput("");
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5 pointer-events-none">
      {/* Chat Panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Draft Assistant Chatbot"
          className="pointer-events-auto w-[calc(100vw-2rem)] sm:w-[375px] h-[min(560px,calc(100vh-6.5rem))] rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0F1114] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200/90 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#111315] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <img
                  src="/eternal-draft-icon.png"
                  alt="Eternal Draft"
                  className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-white/10"
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#111315]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight truncate flex items-center gap-1.5">
                  Draft Assistant
                  <Sparkles className="w-3 h-3 text-[#0369A1] dark:text-[#49B0EA] shrink-0" />
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                  Pricing · Features · Help
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="w-7 h-7 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] flex items-center justify-center transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close chat"
                aria-label="Close chat"
                className="w-7 h-7 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3 text-xs bg-[#F8FAFC] dark:bg-[#08090A]"
          >
            {messages.map((msg, idx) => {
              const isUser = msg.role === "user";
              const isLast = idx === messages.length - 1;
              return (
                <div key={msg.id} className="space-y-2">
                  <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                    <div
                      className={
                        isUser
                          ? "max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2.5 bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] font-medium shadow-xs"
                          : "max-w-[90%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 bg-white dark:bg-[#14171B] text-slate-700 dark:text-zinc-200 border border-slate-200/90 dark:border-white/[0.08] shadow-xs"
                      }
                    >
                      {isUser ? msg.content : renderSafeMarkdown(msg.content)}
                    </div>
                  </div>
                  {!isUser && isLast && !sending && msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pl-0.5">
                      {msg.suggestions.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => void sendMessage(chip)}
                          className="px-2.5 py-1 rounded-full border border-sky-600/25 bg-white hover:bg-sky-50 text-[#0369A1] dark:border-[#49B0EA]/30 dark:bg-[#111315] dark:hover:bg-[#49B0EA]/10 dark:text-[#87D2FA] text-[10px] font-medium transition cursor-pointer"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm px-3.5 py-2.5 bg-white dark:bg-[#14171B] border border-slate-200/90 dark:border-white/[0.08] inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0369A1] dark:bg-[#49B0EA] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0369A1] dark:bg-[#49B0EA] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0369A1] dark:bg-[#49B0EA] animate-bounce" />
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-2.5 border-t border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111315] shrink-0 space-y-2"
          >
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                maxLength={800}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about pricing, plans, templates..."
                className="flex-1 h-9 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#0369A1] dark:focus:border-[#49B0EA]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="w-9 h-9 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] flex items-center justify-center transition disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-between px-1 text-[10px] text-slate-400 dark:text-zinc-500">
              <Link
                href="/pricing"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-0.5 hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition"
              >
                View full Pricing
                <ArrowUpRight className="w-2.5 h-2.5" />
              </Link>
              <a
                href="https://www.instagram.com/eternal_draft/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition"
              >
                @eternal_draft
              </a>
            </div>
          </form>
        </div>
      )}

      {/* Subtle First-Visit Pill Hint */}
      {!open && !dismissedHint && (
        <button
          type="button"
          onClick={() => {
            setDismissedHint(true);
            setOpen(true);
          }}
          className="pointer-events-auto hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#111315]/95 backdrop-blur-md shadow-lg text-[11px] font-medium text-slate-700 dark:text-zinc-200 hover:border-[#0369A1]/40 dark:hover:border-[#49B0EA]/40 transition cursor-pointer"
        >
          <Sparkles className="w-3 h-3 text-[#0369A1] dark:text-[#49B0EA]" />
          Ask about pricing &amp; features
        </button>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => {
          setDismissedHint(true);
          setOpen((v) => !v);
        }}
        aria-label={open ? "Close Draft Assistant" : "Open Draft Assistant"}
        className="pointer-events-auto w-12 h-12 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] shadow-xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        {open ? <X className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
      </button>
    </div>
  );
};
