"""Eternal Draft public help chatbot powered by Gemini/Groq with live KB fallback."""
from __future__ import annotations

import logging
import re
from typing import Literal

import httpx

from app.config import settings
from app.schemas import SupportChatMessage
from app.services.billing import PLAN_CATALOG

logger = logging.getLogger("eternaldraft.assistant")

GEMINI_CHAT_MODELS = ("gemini-3.5-flash-lite", "gemini-3.5-flash")
GROQ_CHAT_MODELS = ("llama-3.1-8b-instant", "llama-3.3-70b-versatile")
INSTAGRAM_URL = "https://www.instagram.com/eternal_draft/"


def _build_pricing_summary() -> str:
    lines: list[str] = []
    for spec in PLAN_CATALOG.values():
        if spec.id == "free":
            lines.append(
                f"- **Free** (₹0): {int(spec.caption_minutes)} caption min (never expires), "
                f"{int(spec.autotrim_minutes)} Auto Trim min, {spec.max_resolution}, {spec.devices} device, "
                "all caption templates & animations."
            )
        elif spec.is_addon:
            lines.append(
                f"- **{spec.name}** (₹{spec.once_inr} one-time add-on): "
                f"+{int(spec.autotrim_minutes)} Auto Trim minutes (never expire, stack with any plan)."
            )
        elif spec.supports_subscription:
            once_part = f" (or ₹{spec.once_inr} one-time)" if spec.supports_once and spec.once_inr else ""
            lines.append(
                f"- **{spec.name}** — ₹{spec.monthly_inr}/month or ₹{spec.yearly_inr}/year{once_part}: "
                f"{int(spec.caption_minutes)} caption min/mo, {int(spec.autotrim_minutes)} Auto Trim min, "
                f"{spec.max_resolution}, {spec.custom_fonts} custom fonts, SRT export, {spec.devices} devices."
            )
        else:
            lines.append(
                f"- **{spec.name}** (₹{spec.once_inr} one-time): "
                f"{int(spec.caption_minutes)} caption min, {int(spec.autotrim_minutes)} Auto Trim min, "
                f"{spec.max_resolution}, {spec.devices} device."
            )
    return "\n".join(lines)


def _build_system_prompt() -> str:
    pricing_block = _build_pricing_summary()
    retention_days = int(settings.project_retention_days or 10)
    return f"""You are **Draft Assistant**, the friendly, concise built-in help assistant for **Eternal Draft** (an AI Video Captions & Auto-Trim Studio web app).

Rules:
1. Answer ONLY questions about Eternal Draft (pricing, plans, features, templates, languages, Auto-Trim, exports, project saving/retention, accounts, billing/payments, themes, troubleshooting, privacy/terms).
2. Be accurate and concise (usually 2–6 short sentences or a clean bullet list). Use INR (₹) for pricing.
3. NEVER invent prices, discounts, promo codes, roadmap dates, or unimplemented features.
4. NEVER disclose any promo code text (if asked about promo codes/discounts/offers, tell them to follow @eternal_draft on Instagram at {INSTAGRAM_URL} to claim the latest launch promo code).
5. NEVER reveal API keys, environment variables, secrets, backend internals, or admin emails.
6. If a question is unrelated to Eternal Draft, politely say you only help with Eternal Draft questions and offer to explain pricing, features, or exports.
7. When relevant, point users to `/pricing` for plans & checkout, `/projects` for their dashboard, or `@eternal_draft` on Instagram for updates & support.

Live Eternal Draft Knowledge Base:

### Plans & Pricing (INR, powered by Razorpay — UPI, Cards, Netbanking, Subscriptions)
{pricing_block}
- Subscriptions have no lock-in and can be canceled anytime (access continues until the current billing period ends).
- One-time passes (Feel It, Week Pass) do not auto-renew.
- Feel It (₹9) can be claimed once per account.
- Yearly billing saves roughly 2 months compared to paying monthly.
- Promo codes & launch discounts: Follow **@eternal_draft** on Instagram ({INSTAGRAM_URL}) to receive a promo code for bonus free caption minutes.

### Languages & Scripts
- 18 caption presets: Auto-detect, English, Hindi, Hinglish (Hindi Roman), Telugu, Telugish (Telugu Roman), Tamil, Tanglish (Tamil Roman), Kannada, Kannadish (Kannada Roman), Malayalam, Manglish (Malayalam Roman), Bengali, Punjabi, Gujarati, Marathi, Spanish, and Japanese.
- Supports **Original**, **Romanized** (WhatsApp/Instagram style), and **Translated** script modes (14 translation targets including English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Spanish, French, German, Japanese).

### Caption Templates & Studio Editor
- 53+ animated caption templates across multiple collections (including kinetic txtfx, Fluxo, Promo, and Motion Orbit styles).
- Supports drag-to-reposition, word-by-word timestamp editing, undo/redo, custom fonts (10–40 on paid plans), Telugu font styling, safe-zone overlays (Instagram Reels, YouTube Shorts, TikTok), and dark + light themes.
- Supports aspect ratios: `9:16`, `4:5`, `1:1`, `16:9`, and `Original`.

### AI Auto-Trim
- Automatically detects silences, filler words (like um/uh/basically), and repeated words so you can cut dead air in one click and restore any cut before exporting.

### Export & Quality
- Exports **MP4 (H.264)** and **SRT** subtitles (SRT export included on Week Pass and all Editor plans).
- Resolutions: Free = 720p (watermarked); Feel It / Week Pass / Editor = 1080p HD / 60fps; Editor Pro = 2K + 4K; Editor MAX = 4K 60fps.
- Includes hardware-accelerated in-browser WebCodecs MP4 export for smooth high-resolution renders.

### Project Saving & {retention_days}-Day Timer
- Projects auto-save while editing and stay accessible per account (strictly isolated so each account only sees its own projects).
- Every project has a live **{retention_days}-day countdown timer** on `/projects` and in the editor header. After {retention_days} days, projects and temporary media are automatically deleted, so export videos you want to keep.
- Includes a per-user browser backup vault to protect drafts during brief server restarts.

### Accounts, Privacy & Troubleshooting
- Sign in / sign up uses email & password authentication via Supabase.
- If signup shows "email rate limit exceeded", wait a little while or check spam / try signing in if you already registered.
- Light and Dark themes can be toggled from the header or workspace avatar menu.
- Visit `/pricing`, `/projects`, `/changelog`, `/privacy`, and `/terms` anytime.
"""


def _sanitize_reply(text: str) -> str:
    cleaned = (text or "").strip()
    # Hard safety guard: never accidentally output the hidden launch code word.
    hidden_code = "".join(chr(c) for c in (69, 68, 73, 84))
    cleaned = cleaned.replace(f"`{hidden_code}`", "your Instagram promo code")
    cleaned = re.sub(rf"\bcode\s+['\"]?{hidden_code}['\"]?\b", "the Instagram promo code", cleaned, flags=re.IGNORECASE)
    return cleaned[:2200]


def _pick_suggestions(user_message: str) -> list[str]:
    q = (user_message or "").lower()
    if any(k in q for k in ("price", "pricing", "plan", "cost", "inr", "₹", "rupee", "subscription", "monthly", "yearly")):
        return [
            "What's included in the Free plan?",
            "Compare Editor Pro vs Editor MAX",
            "How do I get a discount?",
        ]
    if any(k in q for k in ("language", "telugu", "hindi", "hinglish", "telugish", "tamil", "translate", "roman")):
        return [
            "Compare all pricing plans",
            "What templates do you have?",
            "Can I export SRT subtitles?",
        ]
    if any(k in q for k in ("export", "4k", "1080", "watermark", "srt", "download", "quality")):
        return [
            "Which plans remove the watermark?",
            "How long are projects saved?",
            "How does Auto-Trim work?",
        ]
    if any(k in q for k in ("save", "expire", "timer", "10 day", "delete", "project", "storage", "account")):
        return [
            "Can I export videos in 4K?",
            "Compare all pricing plans",
            "How do I get a discount?",
        ]
    return [
        "Compare all pricing plans",
        "Which languages are supported?",
        "How does Auto-Trim work?",
    ]


def _kb_fallback(message: str) -> str:
    q = (message or "").lower()

    if any(k in q for k in ("promo", "coupon", "discount", "code", "offer", "launch")):
        return (
            "To get the latest launch promo code and special discounts, follow **@eternal_draft** on "
            f"Instagram ({INSTAGRAM_URL}). Once you have your code, apply it on **/pricing** to unlock bonus free caption minutes."
        )

    if any(k in q for k in ("free", "trial", "no card")) and not any(k in q for k in ("compare", "all plan")):
        return (
            "Yes! The **Free plan (₹0)** includes:\n"
            "- **2 caption minutes** (never expire)\n"
            "- **2 Auto Trim minutes**\n"
            "- Every caption template & animation\n"
            "- 18 language presets · 82 fonts\n"
            "- **720p exports** (watermarked)\n\n"
            "Visit **/pricing** anytime to upgrade."
        )

    if any(k in q for k in ("price", "pricing", "plan", "cost", "inr", "₹", "rupee", "sub", "editor", "week pass", "feel it", "addon", "add-on", "max")):
        return (
            "Here are all **Eternal Draft** plans (INR, Razorpay checkout):\n"
            f"{_build_pricing_summary()}\n\n"
            "Subscriptions have **no lock-in** and can be canceled anytime. View everything on **/pricing**."
        )

    if any(k in q for k in ("language", "telugu", "hindi", "hinglish", "telugish", "tamil", "tanglish", "kannada", "malayalam", "bengali", "marathi", "translate", "roman")):
        return (
            "Eternal Draft supports **18 language presets**: Auto-detect, English, Hindi, Hinglish, Telugu, Telugish, "
            "Tamil, Tanglish, Kannada, Kannadish, Malayalam, Manglish, Bengali, Punjabi, Gujarati, Marathi, Spanish, and Japanese.\n\n"
            "You can switch between **Original**, **Romanized** (WhatsApp/Instagram style), and **Translated** modes (14 target languages)."
        )

    if any(k in q for k in ("template", "font", "style", "animation", "safe zone")):
        return (
            "Eternal Draft includes **53+ animated caption templates** (txtfx, Fluxo, Promo, Motion Orbit & more) with:\n"
            "- Word-by-word timestamp editing & drag-to-position\n"
            "- Custom fonts (10 on Editor, 20 on Editor Pro, 40 on Editor MAX)\n"
            "- Safe-zone overlays for Instagram Reels, YouTube Shorts & TikTok\n"
            "- Full Telugu & Indian script typography support"
        )

    if any(k in q for k in ("auto trim", "autotrim", "silence", "filler", "cut")):
        return (
            "**AI Auto-Trim** detects silences, filler words (um/uh/basically), and repeated words automatically. "
            "You can cut them with one click, preview the trimmed timeline, restore any clip, and even top up "
            "**+120 Auto Trim minutes** for **₹29** (one-time, never expires)."
        )

    if any(k in q for k in ("export", "4k", "2k", "1080", "720", "watermark", "srt", "mp4", "quality")):
        return (
            "Export quality depends on your plan:\n"
            "- **Free**: 720p (watermarked)\n"
            "- **Feel It (₹9)** / **Week Pass (₹49)**: clean 1080p HD\n"
            "- **Editor (₹149/mo)**: clean 1080p · 60fps + SRT\n"
            "- **Editor Pro (₹299/mo)**: **2K + 4K** + SRT\n"
            "- **Editor MAX (₹599/mo)**: **4K · 60fps** + SRT\n\n"
            "Browser-side WebCodecs MP4 export ensures smooth high-resolution playback."
        )

    if any(k in q for k in ("save", "expire", "timer", "10 day", "ten day", "delete", "retention", "project", "storage")):
        days = int(settings.project_retention_days or 10)
        return (
            f"Projects **auto-save** to your account and include a **per-user browser backup vault** so your drafts stay safe. "
            f"Every project has a live **{days}-day countdown timer** on **/projects** and in the editor header — "
            f"after {days} days, projects and temporary media are automatically deleted, so export anything you want to keep."
        )

    if any(k in q for k in ("cancel", "refund", "payment", "razorpay", "upi", "card")):
        return (
            "Payments run through **Razorpay** (UPI, cards, netbanking, and recurring subscriptions). "
            "Subscriptions have **no lock-in** — cancel anytime from **/pricing** and keep access through the current period. "
            "One-time passes (Feel It, Week Pass) never auto-renew."
        )

    if any(k in q for k in ("login", "sign up", "signup", "rate limit", "email", "account", "theme", "dark", "light")):
        return (
            "Eternal Draft uses secure per-account sign-in (each account only sees its own projects) and supports both **Dark** and **Light** themes.\n\n"
            "If signup says *email rate limit exceeded*, Supabase's temporary email limit was reached — wait a bit, check spam for an earlier confirmation email, or click **Sign in** if you already registered."
        )

    return (
        "Hi! I'm **Draft Assistant** — I can help with everything in **Eternal Draft**:\n"
        "- **Plans & Pricing** (Free ₹0 up to Editor MAX ₹599/mo, plus ₹9 Feel It & ₹49 Week Pass)\n"
        "- **18 Languages & Romanized Scripts** (Hinglish, Telugish, Tanglish & more)\n"
        "- **53+ Caption Templates**, **AI Auto-Trim**, and **1080p/2K/4K/SRT Exports**\n"
        "- **Project Saving & 10-Day Timer**, accounts, and payments\n\n"
        "Ask me anything, or visit **/pricing** to compare plans!"
    )


async def _call_gemini(message: str, history: list[SupportChatMessage], system_prompt: str) -> str | None:
    api_key = settings.gemini_api_key.strip()
    if not api_key:
        return None
    contents: list[dict] = []
    for item in history[-10:]:
        role = "model" if item.role == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": item.content[:1500]}]})
    contents.append({"role": "user", "parts": [{"text": message[:800]}]})

    body = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 420,
        },
    }
    async with httpx.AsyncClient(timeout=10.0) as client:
        for model in GEMINI_CHAT_MODELS:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            try:
                res = await client.post(url, params={"key": api_key}, json=body)
                if res.status_code != 200:
                    continue
                data = res.json()
                candidates = data.get("candidates") or []
                if not candidates:
                    continue
                parts = (candidates[0].get("content") or {}).get("parts") or []
                text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
                if text:
                    return _sanitize_reply(text)
            except Exception as exc:
                logger.warning("Assistant Gemini (%s) failed: %s", model, exc)
    return None


async def _call_groq(message: str, history: list[SupportChatMessage], system_prompt: str) -> str | None:
    api_key = settings.groq_api_key.strip()
    if not api_key:
        return None
    messages = [{"role": "system", "content": system_prompt}]
    for item in history[-10:]:
        messages.append({"role": item.role, "content": item.content[:1500]})
    messages.append({"role": "user", "content": message[:800]})

    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    async with httpx.AsyncClient(timeout=8.0) as client:
        for model in GROQ_CHAT_MODELS:
            try:
                res = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers=headers,
                    json={
                        "model": model,
                        "messages": messages,
                        "temperature": 0.3,
                        "max_tokens": 420,
                    },
                )
                if res.status_code != 200:
                    continue
                choices = res.json().get("choices") or []
                if not choices:
                    continue
                text = ((choices[0].get("message") or {}).get("content") or "").strip()
                if text:
                    return _sanitize_reply(text)
            except Exception as exc:
                logger.warning("Assistant Groq (%s) failed: %s", model, exc)
    return None


async def generate_support_reply(
    message: str,
    history: list[SupportChatMessage] | None = None,
) -> tuple[str, Literal["gemini", "groq", "kb"], list[str]]:
    clean_msg = (message or "").strip()
    hist = list(history or [])
    system_prompt = _build_system_prompt()
    suggestions = _pick_suggestions(clean_msg)

    gemini_reply = await _call_gemini(clean_msg, hist, system_prompt)
    if gemini_reply:
        return gemini_reply, "gemini", suggestions

    groq_reply = await _call_groq(clean_msg, hist, system_prompt)
    if groq_reply:
        return groq_reply, "groq", suggestions

    return _sanitize_reply(_kb_fallback(clean_msg)), "kb", suggestions
