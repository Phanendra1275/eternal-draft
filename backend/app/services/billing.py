from __future__ import annotations

import asyncio
import hashlib
import hmac
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

import razorpay
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import (
    BillingOrderRecord,
    PromoRedemptionRecord,
    UsageRecord,
    ensure_usage_record,
)


class RazorpayAuthError(RuntimeError):
    """Raised when Razorpay rejects API credentials (HTTP 401)."""


@dataclass(frozen=True)
class PlanSpec:
    id: str
    name: str
    tagline: str
    description: str
    monthly_inr: int
    yearly_inr: int
    once_inr: int | None
    caption_minutes: float
    autotrim_minutes: float
    devices: int
    max_resolution: str
    custom_fonts: int
    supports_subscription: bool
    supports_once: bool
    is_addon: bool = False
    duration_days: int | None = None
    features: tuple[str, ...] = ()


PLAN_CATALOG: dict[str, PlanSpec] = {
    "free": PlanSpec(
        id="free",
        name="Free",
        tagline="try it, no card, no clock.",
        description="Sign in and start captioning. Your minutes never expire.",
        monthly_inr=0,
        yearly_inr=0,
        once_inr=0,
        caption_minutes=2.0,
        autotrim_minutes=2.0,
        devices=1,
        max_resolution="720p (watermarked)",
        custom_fonts=0,
        supports_subscription=False,
        supports_once=False,
        features=(
            "2 caption minutes — yours forever",
            "Every caption template & animation",
            "2 Auto Trim minutes",
            "18 language presets · 82 fonts",
            "720p exports (watermarked)",
        ),
    ),
    "feel_it": PlanSpec(
        id="feel_it",
        name="Feel It",
        tagline="taste everything, once.",
        description="The full experience for less than a chai. Once per account.",
        monthly_inr=0,
        yearly_inr=0,
        once_inr=9,
        caption_minutes=3.0,
        autotrim_minutes=3.0,
        devices=1,
        max_resolution="1080p HD",
        custom_fonts=0,
        supports_subscription=False,
        supports_once=True,
        features=(
            "3 caption minutes",
            "3 watermark-free exports",
            "1080p HD",
            "1 device / session",
            "Email support",
        ),
    ),
    "week_pass": PlanSpec(
        id="week_pass",
        name="Week Pass",
        tagline="one project, one week.",
        description="Pay once. No auto-renew, no mandate.",
        monthly_inr=0,
        yearly_inr=0,
        once_inr=49,
        caption_minutes=15.0,
        autotrim_minutes=15.0,
        devices=1,
        max_resolution="1080p HD",
        custom_fonts=0,
        supports_subscription=False,
        supports_once=True,
        duration_days=7,
        features=(
            "15 caption minutes",
            "SRT export",
            "Clean 1080p exports",
            "1 device / session",
            "Email support",
        ),
    ),
    "editor": PlanSpec(
        id="editor",
        name="Editor",
        tagline="No lock-in — cancel anytime",
        description="Everything a weekly creator needs",
        monthly_inr=149,
        yearly_inr=1490,
        once_inr=149,
        caption_minutes=90.0,
        autotrim_minutes=30.0,
        devices=2,
        max_resolution="1080p · 60fps",
        custom_fonts=10,
        supports_subscription=True,
        supports_once=True,
        duration_days=30,
        features=(
            "90 caption minutes / month",
            "30 Auto Trim minutes",
            "Clean 1080p · 60fps exports",
            "10 custom fonts",
            "SRT export",
            "2 devices / sessions",
            "Email support",
        ),
    ),
    "editor_pro": PlanSpec(
        id="editor_pro",
        name="Editor Pro",
        tagline="No lock-in — cancel anytime",
        description="Built for long-form volume",
        monthly_inr=299,
        yearly_inr=2990,
        once_inr=299,
        caption_minutes=240.0,
        autotrim_minutes=90.0,
        devices=3,
        max_resolution="4K + 2K",
        custom_fonts=20,
        supports_subscription=True,
        supports_once=True,
        duration_days=30,
        features=(
            "4 hours of captions / month",
            "90 Auto Trim minutes",
            "4K + 2K export",
            "20 custom fonts",
            "SRT export",
            "3 devices / sessions",
            "First access to new features",
            "Priority support chat",
        ),
    ),
    "editor_max": PlanSpec(
        id="editor_max",
        name="Editor MAX",
        tagline="No lock-in — cancel anytime",
        description="The whole studio, one seat price",
        monthly_inr=599,
        yearly_inr=5990,
        once_inr=None,
        caption_minutes=600.0,
        autotrim_minutes=220.0,
        devices=5,
        max_resolution="4K · 60fps",
        custom_fonts=40,
        supports_subscription=True,
        supports_once=False,
        duration_days=30,
        features=(
            "10 hours of captions / month",
            "220 Auto Trim minutes",
            "4K · 60fps export",
            "40 custom fonts",
            "SRT export",
            "5 devices / sessions",
            "First access to new features",
            "Priority support chat",
        ),
    ),
    "autotrim_120": PlanSpec(
        id="autotrim_120",
        name="Auto Trim +120 min",
        tagline="",
        description="Top-up pack for heavy trimmers — the minutes never expire and stack with your plan.",
        monthly_inr=0,
        yearly_inr=0,
        once_inr=29,
        caption_minutes=0.0,
        autotrim_minutes=120.0,
        devices=0,
        max_resolution="",
        custom_fonts=0,
        supports_subscription=False,
        supports_once=True,
        is_addon=True,
    ),
}

PLAN_RANK = {
    "free": 0,
    "feel_it": 1,
    "week_pass": 2,
    "editor": 3,
    "editor_pro": 4,
    "editor_max": 5,
}


def is_razorpay_configured() -> bool:
    return bool(settings.razorpay_key_id.strip() and settings.razorpay_key_secret.strip())


def _get_razorpay_client() -> razorpay.Client:
    return razorpay.Client(
        auth=(settings.razorpay_key_id.strip(), settings.razorpay_key_secret.strip())
    )


def _is_auth_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return (
        "authentication failed" in msg
        or "unauthorized" in msg
        or "401" in msg
        or "invalid api key" in msg
    )


def get_razorpay_plan_id(plan_id: str, billing_cycle: str) -> str:
    mapping = {
        ("editor", "monthly"): settings.razorpay_plan_editor_monthly,
        ("editor", "yearly"): settings.razorpay_plan_editor_yearly,
        ("editor_pro", "monthly"): settings.razorpay_plan_pro_monthly,
        ("editor_pro", "yearly"): settings.razorpay_plan_pro_yearly,
        ("editor_max", "monthly"): settings.razorpay_plan_max_monthly,
        ("editor_max", "yearly"): settings.razorpay_plan_max_yearly,
    }
    return mapping.get((plan_id, billing_cycle), "").strip()


def compute_amount_inr(plan_id: str, purchase_mode: str, billing_cycle: str) -> int:
    spec = PLAN_CATALOG[plan_id]
    if purchase_mode == "addon":
        if not spec.is_addon or spec.once_inr is None:
            raise ValueError("Selected plan is not an add-on pack.")
        return spec.once_inr
    if purchase_mode == "once":
        if not spec.supports_once:
            raise ValueError("One-time purchase is not available for this plan.")
        if spec.supports_subscription and billing_cycle == "yearly":
            return spec.yearly_inr
        if spec.once_inr is None:
            raise ValueError("One-time price is missing for this plan.")
        return spec.once_inr
    if purchase_mode == "subscription":
        if not spec.supports_subscription:
            raise ValueError("Subscriptions are only available for recurring plans.")
        if billing_cycle == "yearly":
            return spec.yearly_inr
        if billing_cycle == "monthly":
            return spec.monthly_inr
        raise ValueError("Recurring subscriptions require monthly or yearly billing cycle.")
    raise ValueError("Unsupported purchase mode.")


def serialize_catalog() -> dict[str, Any]:
    configured = is_razorpay_configured()
    plans = []
    for spec in PLAN_CATALOG.values():
        plans.append(
            {
                "id": spec.id,
                "name": spec.name,
                "tagline": spec.tagline,
                "description": spec.description,
                "monthlyInr": spec.monthly_inr,
                "yearlyInr": spec.yearly_inr,
                "onceInr": spec.once_inr,
                "captionMinutes": spec.caption_minutes,
                "autoTrimMinutes": spec.autotrim_minutes,
                "devices": spec.devices,
                "maxResolution": spec.max_resolution,
                "customFonts": spec.custom_fonts,
                "supportsSubscription": spec.supports_subscription,
                "supportsOnce": spec.supports_once,
                "isAddon": spec.is_addon,
                "features": list(spec.features),
                "subscriptionMonthlyReady": configured
                and bool(get_razorpay_plan_id(spec.id, "monthly")),
                "subscriptionYearlyReady": configured
                and bool(get_razorpay_plan_id(spec.id, "yearly")),
            }
        )
    return {
        "currency": "INR",
        "razorpayConfigured": configured,
        "keyId": settings.razorpay_key_id.strip() if configured else None,
        "plans": plans,
    }


def verify_order_signature(order_id: str, payment_id: str, signature: str) -> bool:
    secret = settings.razorpay_key_secret.strip().encode("utf-8")
    payload = f"{order_id}|{payment_id}".encode("utf-8")
    digest = hmac.new(secret, payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(digest, signature.strip())


def verify_subscription_signature(subscription_id: str, payment_id: str, signature: str) -> bool:
    secret = settings.razorpay_key_secret.strip().encode("utf-8")
    payload = f"{payment_id}|{subscription_id}".encode("utf-8")
    digest = hmac.new(secret, payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(digest, signature.strip())


def verify_webhook_signature(raw_body: bytes, signature: str) -> bool:
    secret = settings.razorpay_webhook_secret.strip().encode("utf-8")
    if not secret or not signature:
        return False
    digest = hmac.new(secret, raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(digest, signature.strip())


async def razorpay_create_order(
    *, amount_paise: int, receipt: str, notes: dict[str, str]
) -> dict[str, Any]:
    if amount_paise < 100:
        raise ValueError("Minimum order amount is 100 paise (INR 1.00).")

    def _create() -> dict[str, Any]:
        client = _get_razorpay_client()
        return client.order.create(
            {
                "amount": amount_paise,
                "currency": "INR",
                "receipt": receipt[:40],
                "notes": notes,
            }
        )

    try:
        return await asyncio.to_thread(_create)
    except Exception as exc:
        if _is_auth_error(exc):
            raise RazorpayAuthError(str(exc)) from exc
        raise


async def razorpay_create_subscription(
    *, razorpay_plan_id: str, billing_cycle: str, notes: dict[str, str]
) -> dict[str, Any]:
    total_count = 12 if billing_cycle == "yearly" else 120

    def _create() -> dict[str, Any]:
        client = _get_razorpay_client()
        return client.subscription.create(
            {
                "plan_id": razorpay_plan_id,
                "total_count": total_count,
                "quantity": 1,
                "customer_notify": 1,
                "notes": notes,
            }
        )

    try:
        return await asyncio.to_thread(_create)
    except Exception as exc:
        if _is_auth_error(exc):
            raise RazorpayAuthError(str(exc)) from exc
        raise


async def razorpay_cancel_subscription(razorpay_subscription_id: str) -> dict[str, Any]:
    def _cancel() -> dict[str, Any]:
        client = _get_razorpay_client()
        return client.subscription.cancel(
            razorpay_subscription_id, {"cancel_at_cycle_end": 1}
        )

    try:
        return await asyncio.to_thread(_cancel)
    except Exception as exc:
        if _is_auth_error(exc):
            raise RazorpayAuthError(str(exc)) from exc
        raise


async def apply_entitlement_for_order(
    db: AsyncSession,
    order: BillingOrderRecord,
    payment_id: str | None = None,
    *,
    is_renewal: bool = False,
) -> UsageRecord:
    """Grant minutes and plan entitlements idempotently for a paid order or renewal."""
    usage = await ensure_usage_record(db, order.user_id)
    if order.status == "paid" and not is_renewal:
        return usage

    spec = PLAN_CATALOG[order.plan_id]
    now = datetime.now(timezone.utc)

    if order.purchase_mode == "addon":
        usage.auto_trim_bonus_minutes = (
            float(usage.auto_trim_bonus_minutes or 0.0) + spec.autotrim_minutes
        )
    elif order.plan_id == "feel_it":
        usage.feel_it_used = True
        usage.minutes_limit = float(usage.minutes_limit or 0.0) + spec.caption_minutes
        usage.auto_trim_minutes_limit = (
            float(usage.auto_trim_minutes_limit or 0.0) + spec.autotrim_minutes
        )
        if PLAN_RANK.get(usage.plan_id, 0) < PLAN_RANK["feel_it"]:
            usage.plan_id = "feel_it"
            usage.billing_cycle = "once"
    elif order.plan_id == "week_pass":
        usage.minutes_limit = float(usage.minutes_limit or 0.0) + spec.caption_minutes
        usage.auto_trim_minutes_limit = (
            float(usage.auto_trim_minutes_limit or 0.0) + spec.autotrim_minutes
        )
        if PLAN_RANK.get(usage.plan_id, 0) <= PLAN_RANK["week_pass"]:
            usage.plan_id = "week_pass"
            usage.billing_cycle = "once"
            usage.current_period_end = now + timedelta(days=7)
    else:
        days = 365 if order.billing_cycle == "yearly" else 30
        usage.plan_id = spec.id
        usage.billing_cycle = order.billing_cycle
        usage.current_period_end = now + timedelta(days=days)
        if order.purchase_mode == "subscription":
            usage.subscription_status = "active"
            if order.razorpay_subscription_id:
                usage.razorpay_subscription_id = order.razorpay_subscription_id
        else:
            usage.subscription_status = "inactive"
        if is_renewal or order.purchase_mode == "subscription":
            usage.minutes_used = 0.0
            usage.minutes_limit = spec.caption_minutes
            usage.auto_trim_minutes_used = 0.0
            usage.auto_trim_minutes_limit = spec.autotrim_minutes
        else:
            usage.minutes_limit = max(float(usage.minutes_limit or 0.0), spec.caption_minutes)
            usage.auto_trim_minutes_limit = max(
                float(usage.auto_trim_minutes_limit or 0.0), spec.autotrim_minutes
            )

    if payment_id:
        order.razorpay_payment_id = payment_id
    order.status = "paid"
    order.updated_at = now
    await db.commit()
    await db.refresh(usage)
    return usage


async def find_order_for_webhook(
    db: AsyncSession,
    *,
    order_id: str | None = None,
    subscription_id: str | None = None,
) -> BillingOrderRecord | None:
    if order_id:
        rec = await db.scalar(
            select(BillingOrderRecord).where(BillingOrderRecord.razorpay_order_id == order_id)
        )
        if rec:
            return rec
    if subscription_id:
        rec = await db.scalar(
            select(BillingOrderRecord)
            .where(BillingOrderRecord.razorpay_subscription_id == subscription_id)
            .order_by(BillingOrderRecord.created_at.desc())
        )
        if rec:
            return rec
    return None


@dataclass(frozen=True)
class PromoSpec:
    code: str
    label: str
    target_caption_minutes: float
    active: bool = True


PROMO_CODES: dict[str, PromoSpec] = {
    "EDIT": PromoSpec(
        code="EDIT",
        label="New Year 2027 & Launch Offer",
        target_caption_minutes=5.0,
        active=True,
    ),
}


def normalize_promo_code(raw_code: str) -> str:
    return (raw_code or "").strip().upper()


async def list_redeemed_promos(db: AsyncSession, user_id: str) -> list[str]:
    rows = (
        await db.scalars(
            select(PromoRedemptionRecord.code).where(
                PromoRedemptionRecord.user_id == user_id
            )
        )
    ).all()
    return sorted({str(c) for c in rows if c})


async def redeem_promo_code(
    db: AsyncSession, user_id: str, raw_code: str
) -> dict[str, Any]:
    """Redeem a launch promo code idempotently for a signed-in user."""
    code = normalize_promo_code(raw_code)
    spec = PROMO_CODES.get(code)
    if not spec or not spec.active:
        raise ValueError(
            "Invalid promo code. Follow @eternal_draft on Instagram to get your launch code."
        )

    usage = await ensure_usage_record(db, user_id)
    current_limit = float(usage.minutes_limit or settings.free_tier_minutes)
    minutes_used = round(float(usage.minutes_used or 0.0), 2)

    redemption_id = f"{user_id}:{spec.code}"
    existing = await db.get(PromoRedemptionRecord, redemption_id)
    if existing:
        return {
            "ok": False,
            "code": spec.code,
            "bonusMinutes": round(float(existing.bonus_minutes or 0.0), 2),
            "minutesLimit": round(current_limit, 2),
            "minutesUsed": minutes_used,
            "alreadyRedeemed": True,
            "eligible": False,
            "message": f"Code {spec.code} has already been claimed on your account.",
        }

    if current_limit >= spec.target_caption_minutes:
        return {
            "ok": False,
            "code": spec.code,
            "bonusMinutes": 0.0,
            "minutesLimit": round(current_limit, 2),
            "minutesUsed": minutes_used,
            "alreadyRedeemed": False,
            "eligible": False,
            "message": (
                f"Your plan already includes {current_limit:g} caption minutes "
                f"(above the {spec.target_caption_minutes:g} min launch offer)."
            ),
        }

    bonus = round(spec.target_caption_minutes - current_limit, 2)
    rec = PromoRedemptionRecord(
        id=redemption_id,
        user_id=user_id,
        code=spec.code,
        bonus_minutes=bonus,
    )
    db.add(rec)
    usage.minutes_limit = spec.target_caption_minutes
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        existing = await db.get(PromoRedemptionRecord, redemption_id)
        usage = await ensure_usage_record(db, user_id)
        return {
            "ok": False,
            "code": spec.code,
            "bonusMinutes": round(float(existing.bonus_minutes if existing else 0.0), 2),
            "minutesLimit": round(float(usage.minutes_limit or settings.free_tier_minutes), 2),
            "minutesUsed": round(float(usage.minutes_used or 0.0), 2),
            "alreadyRedeemed": True,
            "eligible": False,
            "message": f"Code {spec.code} has already been claimed on your account.",
        }

    await db.refresh(usage)
    new_limit = round(float(usage.minutes_limit or spec.target_caption_minutes), 2)
    return {
        "ok": True,
        "code": spec.code,
        "bonusMinutes": bonus,
        "minutesLimit": new_limit,
        "minutesUsed": round(float(usage.minutes_used or 0.0), 2),
        "alreadyRedeemed": False,
        "eligible": True,
        "message": (
            f"Code {spec.code} applied — {new_limit:g} caption minutes unlocked "
            f"(+{bonus:g} min bonus)."
        ),
    }
