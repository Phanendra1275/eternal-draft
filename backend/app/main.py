import asyncio
import json
import logging
import os
import shutil
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, Optional

from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import AuthUser, get_current_user
from app.config import EXPORTS_DIR, TEMP_DIR, UPLOADS_DIR, settings
from app.database import (
    AsyncSessionLocal,
    BillingOrderRecord,
    ProjectRecord,
    RateLimitRuleRecord,
    UsageRecord,
    WebhookEventRecord,
    ensure_usage_record,
    get_db,
    init_db,
)
from app.schemas import (
    AdminDailyLimitsUpdate,
    AdminRateLimitRuleUpdate,
    BillingCheckoutRequest,
    BillingOrderSummary,
    BillingStatusResponse,
    BillingVerifyRequest,
    ExportResponse,
    ExportStartResponse,
    ExportStatusResponse,
    ExportVideoRequest,
    JobStatusResponse,
    ProjectData,
    ProjectUpdatePayload,
    PromoRedeemRequest,
    PromoRedeemResponse,
    StyleConfig,
    SupportChatRequest,
    SupportChatResponse,
)
from app.services.assistant import generate_support_reply
from app.services.admin import (
    check_daily_usage_limit,
    compute_admin_overview,
    ensure_default_rate_limit_rules,
    get_admin_email_set,
    get_or_create_system_settings,
    is_admin_email,
    rate_limiter,
    record_daily_usage,
    require_admin,
)
from app.services.billing import (
    PLAN_CATALOG,
    RazorpayAuthError,
    apply_entitlement_for_order,
    compute_amount_inr,
    find_order_for_webhook,
    get_razorpay_plan_id,
    is_razorpay_configured,
    list_redeemed_promos,
    razorpay_cancel_subscription,
    razorpay_create_order,
    razorpay_create_subscription,
    redeem_promo_code,
    serialize_catalog,
    verify_order_signature,
    verify_subscription_signature,
    verify_webhook_signature,
)
from app.services.ai import (
    detect_auto_trim_cuts,
    transcribe_audio,
    transliterate_or_translate_words,
)
from app.services.media import (
    detect_silences,
    export_burned_mp4,
    export_remotion_mp4,
    extract_audio,
    generate_srt,
    generate_vtt,
    get_container_memory_mb,
    get_target_dimensions,
    probe_media,
)
from app.services.pipeline import process_project_pipeline


ALLOWED_VIDEO_EXTS = {".mp4", ".mov", ".webm"}
ALLOWED_AUDIO_EXTS = {".mp3", ".wav"}
logger = logging.getLogger("eternaldraft")


async def _cleanup_old_files(max_age_seconds: float) -> None:
    """Remove generated uploads/exports/temp files older than max_age_seconds."""
    now = time.time()
    for root in (UPLOADS_DIR, EXPORTS_DIR, TEMP_DIR):
        if not root.exists():
            continue
        for entry in root.rglob("*"):
            if not entry.is_file():
                continue
            try:
                if now - entry.stat().st_mtime > max_age_seconds:
                    entry.unlink(missing_ok=True)
            except OSError:
                pass


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def _project_expires_at(rec: ProjectRecord) -> datetime:
    if rec.expires_at is not None:
        return _as_utc(rec.expires_at)  # type: ignore[return-value]
    base = _as_utc(rec.created_at) or datetime.now(timezone.utc)
    return base + timedelta(days=int(settings.project_retention_days))


def _delete_project_files(project_id: str, media_filename: Optional[str]) -> None:
    if media_filename:
        try:
            uploads_root = UPLOADS_DIR.resolve()
            media_path = (UPLOADS_DIR / media_filename).resolve()
            if media_path.parent == uploads_root and media_path.is_file():
                media_path.unlink(missing_ok=True)
        except OSError:
            pass
    try:
        (UPLOADS_DIR / "thumbs" / f"{project_id}.jpg").unlink(missing_ok=True)
    except OSError:
        pass
    prefix = project_id[:8]
    if prefix and EXPORTS_DIR.exists():
        for pattern in (f"eternaldraft-{prefix}-*.mp4", f"eternalcut-{prefix}-*.mp4"):
            for export_file in EXPORTS_DIR.glob(pattern):
                try:
                    export_file.unlink(missing_ok=True)
                except OSError:
                    pass


async def _purge_expired_projects(db: Optional[AsyncSession] = None) -> int:
    """Remove projects past their 10-day expiration along with their media/thumbs/exports."""
    now = datetime.now(timezone.utc)
    if db is None:
        async with AsyncSessionLocal() as session:
            return await _purge_expired_projects(session)
    rows = (await db.scalars(select(ProjectRecord))).all()
    expired = [r for r in rows if _project_expires_at(r) <= now]
    if not expired:
        return 0
    to_remove_files = [(r.id, r.media_filename) for r in expired]
    for r in expired:
        await db.delete(r)
    await db.commit()
    for pid, fname in to_remove_files:
        _delete_project_files(pid, fname)
    return len(expired)


def _attach_project_timestamps(data: ProjectData, rec: ProjectRecord) -> ProjectData:
    expires = _project_expires_at(rec)
    created = _as_utc(rec.created_at)
    updated = _as_utc(rec.updated_at)
    data.createdAt = created.isoformat() if created else None
    data.updatedAt = updated.isoformat() if updated else None
    data.expiresAt = expires.isoformat()
    return data


async def _periodic_cleanup_loop() -> None:
    max_age = max(
        300.0,
        float(settings.project_retention_days) * 86400.0,
        float(settings.file_retention_hours) * 3600.0,
    )
    # Run initial cleanup only in containerized/tmp mode to avoid deleting local dev demos
    if os.name == "posix" or os.getenv("STORAGE_DIR"):
        await _purge_expired_projects()
        await _cleanup_old_files(max_age)
    while True:
        await asyncio.sleep(1800)
        await _purge_expired_projects()
        if os.name == "posix" or os.getenv("STORAGE_DIR"):
            await _cleanup_old_files(max_age)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    for directory in (UPLOADS_DIR, EXPORTS_DIR, TEMP_DIR):
        directory.mkdir(parents=True, exist_ok=True)
    await init_db()
    async with AsyncSessionLocal() as session:
        await get_or_create_system_settings(session)
        rule_rows = await ensure_default_rate_limit_rules(session)
        rate_limiter.update_cache(rule_rows)
    cleanup_task = asyncio.create_task(_periodic_cleanup_loop())
    try:
        yield
    finally:
        cleanup_task.cancel()
        try:
            await cleanup_task
        except asyncio.CancelledError:
            pass


app = FastAPI(title="Eternal Draft Studio API", version="1.0.0", lifespan=lifespan)

raw_origins = os.getenv("ALLOWED_ORIGINS") or settings.allowed_origins or settings.cors_origins or "*"
origins = [o.strip() for o in raw_origins.split(",") if o.strip()] or ["*"]
allow_all = "*" in origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if allow_all else origins,
    allow_credentials=not allow_all,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")
app.mount("/exports", StaticFiles(directory=str(EXPORTS_DIR)), name="exports")


@app.middleware("http")
async def _rate_limit_middleware(request: Request, call_next):
    path = request.url.path
    if (
        request.method == "OPTIONS"
        or not path.startswith("/api/")
        or path == "/api/health"
        or path.startswith("/api/admin/")
        or path == "/api/billing/webhook"
    ):
        return await call_next(request)
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    client_ip = forwarded or (request.client.host if request.client else "unknown")
    await rate_limiter.refresh_if_stale()
    allowed, retry_after, _remaining = rate_limiter.evaluate("api_general", client_ip)
    if not allowed:
        return JSONResponse(
            status_code=429,
            headers={"Retry-After": str(retry_after)},
            content={
                "detail": {
                    "code": "RATE_LIMITED",
                    "ruleKey": "api_general",
                    "retryAfter": retry_after,
                    "error_message": f"Rate limit exceeded. Please wait {retry_after}s and try again.",
                }
            },
        )
    return await call_next(request)


@app.get("/api/admin/access")
async def admin_access(user: AuthUser = Depends(get_current_user)):
    configured = bool(get_admin_email_set())
    return {
        "isAdmin": is_admin_email(user.email),
        "configured": configured,
    }


@app.get("/api/admin/overview")
async def admin_overview(
    days: int = Query(14, ge=7, le=90),
    _admin: AuthUser = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    return await compute_admin_overview(db, days=days)


@app.put("/api/admin/limits")
async def admin_update_limits(
    payload: AdminDailyLimitsUpdate,
    admin: AuthUser = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    cfg = await get_or_create_system_settings(db)
    cfg.free_daily_projects_limit = int(payload.freeDailyProjectsLimit)
    cfg.free_daily_minutes_limit = float(payload.freeDailyMinutesLimit)
    cfg.free_daily_exports_limit = int(payload.freeDailyExportsLimit)
    cfg.sub_daily_projects_limit = int(payload.subDailyProjectsLimit)
    cfg.sub_daily_minutes_limit = float(payload.subDailyMinutesLimit)
    cfg.sub_daily_exports_limit = int(payload.subDailyExportsLimit)
    cfg.enforce_daily_limits = bool(payload.enforceDailyLimits)
    cfg.updated_by = admin.email or admin.id
    cfg.updated_at = datetime.now(timezone.utc)
    await db.commit()
    return {
        "ok": True,
        "freeDailyProjectsLimit": cfg.free_daily_projects_limit,
        "freeDailyMinutesLimit": cfg.free_daily_minutes_limit,
        "freeDailyExportsLimit": cfg.free_daily_exports_limit,
        "subDailyProjectsLimit": cfg.sub_daily_projects_limit,
        "subDailyMinutesLimit": cfg.sub_daily_minutes_limit,
        "subDailyExportsLimit": cfg.sub_daily_exports_limit,
        "enforceDailyLimits": cfg.enforce_daily_limits,
        "updatedAt": cfg.updated_at.isoformat() if cfg.updated_at else None,
        "updatedBy": cfg.updated_by,
    }


@app.put("/api/admin/rate-limits/{rule_key}")
async def admin_update_rate_limit(
    rule_key: str,
    payload: AdminRateLimitRuleUpdate,
    admin: AuthUser = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    await ensure_default_rate_limit_rules(db)
    rule = await db.get(RateLimitRuleRecord, rule_key)
    if not rule:
        raise HTTPException(status_code=404, detail=f"Unknown rate limit rule '{rule_key}'.")
    rule.max_requests = int(payload.maxRequests)
    rule.window_seconds = int(payload.windowSeconds)
    rule.enabled = bool(payload.enabled)
    rule.updated_by = admin.email or admin.id
    rule.updated_at = datetime.now(timezone.utc)
    await db.commit()
    all_rules = await ensure_default_rate_limit_rules(db)
    rate_limiter.update_cache(all_rules)
    stats = rate_limiter.get_rule_stats(rule.rule_key)
    return {
        "ok": True,
        "ruleKey": rule.rule_key,
        "label": rule.label,
        "description": rule.description,
        "maxRequests": int(rule.max_requests),
        "windowSeconds": int(rule.window_seconds),
        "enabled": bool(rule.enabled),
        "blockedCount": stats["blockedCount"],
        "activeClients": stats["activeClients"],
        "updatedAt": rule.updated_at.isoformat() if rule.updated_at else None,
        "updatedBy": rule.updated_by,
    }


@app.post("/api/admin/rate-limits/reset-stats")
async def admin_reset_rate_limit_stats(_admin: AuthUser = Depends(require_admin)):
    rate_limiter.reset_stats()
    return {"ok": True}


@app.post("/api/admin/purge-expired")
async def admin_purge_expired(
    _admin: AuthUser = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    purged = await _purge_expired_projects(db)
    return {"ok": True, "purgedCount": purged}


@app.get("/api/health")
async def health():
    ram_mb = get_container_memory_mb()
    force_remotion = os.getenv("REMOTION_FORCE", "0") == "1"
    frontend_dir = Path(__file__).resolve().parent.parent.parent / "frontend"
    has_render_script = (frontend_dir / "remotion" / "render.mjs").exists()
    has_remotion_pkg = (frontend_dir / "node_modules" / "@remotion" / "renderer").exists()
    setup_state = os.getenv("REMOTION_SETUP_STATE", "ready")
    remotion_ready = (
        (force_remotion or ram_mb > 1024)
        and has_render_script
        and has_remotion_pkg
        and setup_state == "ready"
    )
    return {
        "status": "ok",
        "service": "eternaldraft-backend",
        "memoryMb": ram_mb,
        "remotionState": setup_state,
        "remotionAvailable": remotion_ready,
    }


async def _find_project(db: AsyncSession, project_id: str, user: AuthUser) -> ProjectRecord | None:
    """Look up a project, treating one owned by somebody else as nonexistent."""
    return await db.scalar(
        select(ProjectRecord).where(
            ProjectRecord.id == project_id, ProjectRecord.user_id == user.id
        )
    )


async def _require_project(db: AsyncSession, project_id: str, user: AuthUser) -> ProjectRecord:
    rec = await _find_project(db, project_id, user)
    if not rec:
        raise HTTPException(status_code=404, detail="Project not found")
    return rec


async def _claimable_project(
    db: AsyncSession, project_id: str, user: AuthUser
) -> ProjectRecord | None:
    """For routes that re-create media after a storage reset, where the row may be gone.

    Returns the caller's row, or None if no row exists. Rejects IDs that are not UUIDs (they
    become file names) and IDs that belong to someone else (their media would be overwritten).
    """
    try:
        valid = str(uuid.UUID(project_id)) == project_id
    except ValueError:
        valid = False
    rec = await db.get(ProjectRecord, project_id) if valid else None
    if not valid or (rec and rec.user_id != user.id):
        raise HTTPException(status_code=404, detail="Project not found")
    return rec


@app.post("/api/assistant/chat", response_model=SupportChatResponse)
async def assistant_chat(
    payload: SupportChatRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    client_ip = forwarded or (request.client.host if request.client else "unknown")
    await rate_limiter.check("support_chat", client_ip, db)
    reply, source, suggestions = await generate_support_reply(payload.message, payload.history)
    return SupportChatResponse(reply=reply, source=source, suggestions=suggestions)


@app.get("/api/usage")
async def get_usage(
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    usage = await db.get(UsageRecord, user.id)
    if not usage:
        return {
            "minutesUsed": 0.0,
            "minutesLimit": settings.free_tier_minutes,
            "autoTrimUsed": 0.0,
            "autoTrimLimit": settings.free_tier_autotrim_minutes,
            "autoTrimBonus": 0.0,
            "planId": "free",
            "billingCycle": None,
            "subscriptionStatus": "inactive",
            "currentPeriodEnd": None,
            "feelItUsed": False,
        }
    return {
        "minutesUsed": round(usage.minutes_used, 2),
        "minutesLimit": usage.minutes_limit,
        "autoTrimUsed": round(usage.auto_trim_minutes_used or 0.0, 2),
        "autoTrimLimit": usage.auto_trim_minutes_limit or settings.free_tier_autotrim_minutes,
        "autoTrimBonus": round(usage.auto_trim_bonus_minutes or 0.0, 2),
        "planId": usage.plan_id or "free",
        "billingCycle": usage.billing_cycle,
        "subscriptionStatus": usage.subscription_status or "inactive",
        "currentPeriodEnd": (
            usage.current_period_end.isoformat() if usage.current_period_end else None
        ),
        "feelItUsed": bool(usage.feel_it_used),
    }


def _serialize_billing_status(
    usage: UsageRecord,
    orders: list[BillingOrderRecord],
    redeemed_promos: list[str] | None = None,
) -> BillingStatusResponse:
    return BillingStatusResponse(
        planId=usage.plan_id or "free",
        billingCycle=usage.billing_cycle,
        subscriptionStatus=usage.subscription_status or "inactive",
        currentPeriodEnd=(
            usage.current_period_end.isoformat() if usage.current_period_end else None
        ),
        feelItUsed=bool(usage.feel_it_used),
        minutesUsed=round(usage.minutes_used or 0.0, 2),
        minutesLimit=float(usage.minutes_limit or settings.free_tier_minutes),
        autoTrimUsed=round(usage.auto_trim_minutes_used or 0.0, 2),
        autoTrimLimit=float(
            usage.auto_trim_minutes_limit or settings.free_tier_autotrim_minutes
        ),
        autoTrimBonus=round(usage.auto_trim_bonus_minutes or 0.0, 2),
        redeemedPromos=list(redeemed_promos or []),
        recentOrders=[
            BillingOrderSummary(
                id=o.id,
                planId=o.plan_id,
                purchaseMode=o.purchase_mode,
                billingCycle=o.billing_cycle,
                amountInr=int(round((o.amount_paise or 0) / 100)),
                status=o.status,
                createdAt=o.created_at.isoformat() if o.created_at else None,
            )
            for o in orders
        ],
    )


@app.get("/api/billing/plans")
async def get_billing_plans():
    return serialize_catalog()


@app.get("/api/billing/status", response_model=BillingStatusResponse)
async def get_billing_status(
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    usage = await ensure_usage_record(db, user.id)
    orders = (
        await db.scalars(
            select(BillingOrderRecord)
            .where(BillingOrderRecord.user_id == user.id)
            .order_by(desc(BillingOrderRecord.created_at))
            .limit(10)
        )
    ).all()
    redeemed_promos = await list_redeemed_promos(db, user.id)
    return _serialize_billing_status(usage, list(orders), redeemed_promos)


@app.post("/api/billing/redeem", response_model=PromoRedeemResponse)
async def redeem_billing_promo(
    payload: PromoRedeemRequest,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await rate_limiter.check("promo_redeem", user.id, db)
    try:
        result = await redeem_promo_code(db, user.id, payload.code)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "INVALID_PROMO_CODE", "error_message": str(exc)},
        )
    return PromoRedeemResponse(**result)


@app.post("/api/billing/checkout")
async def create_billing_checkout(
    payload: BillingCheckoutRequest,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await rate_limiter.check("billing_checkout", user.id, db)
    if payload.planId not in PLAN_CATALOG:
        raise HTTPException(status_code=400, detail="Unknown plan.")

    usage = await ensure_usage_record(db, user.id)
    if payload.planId == "feel_it" and usage.feel_it_used:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "FEEL_IT_ALREADY_USED",
                "error_message": "Feel It can only be claimed once per account.",
            },
        )

    try:
        amount_inr = compute_amount_inr(payload.planId, payload.purchaseMode, payload.billingCycle)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    amount_paise = amount_inr * 100
    if amount_paise < 100:
        raise HTTPException(
            status_code=400,
            detail="Minimum Razorpay order amount is 100 paise (INR 1.00).",
        )

    if not is_razorpay_configured():
        raise HTTPException(
            status_code=503,
            detail={
                "code": "RAZORPAY_NOT_CONFIGURED",
                "error_message": (
                    "Razorpay test/live keys are not configured yet. Add RAZORPAY_KEY_ID and "
                    "RAZORPAY_KEY_SECRET in backend/.env to enable live checkout."
                ),
            },
        )

    order_record_id = str(uuid.uuid4())
    spec = PLAN_CATALOG[payload.planId]
    notes = {
        "orderRecordId": order_record_id,
        "userId": user.id,
        "planId": payload.planId,
        "purchaseMode": payload.purchaseMode,
        "billingCycle": payload.billingCycle,
    }

    try:
        if payload.purchaseMode == "subscription":
            rzp_plan_id = get_razorpay_plan_id(payload.planId, payload.billingCycle)
            if not rzp_plan_id:
                raise HTTPException(
                    status_code=503,
                    detail={
                        "code": "RAZORPAY_PLAN_NOT_CONFIGURED",
                        "error_message": (
                            f"Razorpay subscription plan ID for {spec.name} ({payload.billingCycle}) "
                            "is not configured yet. Use 'Buy once' or add the RAZORPAY_PLAN_* env var."
                        ),
                    },
                )
            rzp_sub = await razorpay_create_subscription(
                razorpay_plan_id=rzp_plan_id,
                billing_cycle=payload.billingCycle,
                notes=notes,
            )
            record = BillingOrderRecord(
                id=order_record_id,
                user_id=user.id,
                plan_id=payload.planId,
                purchase_mode="subscription",
                billing_cycle=payload.billingCycle,
                amount_paise=amount_paise,
                currency="INR",
                razorpay_subscription_id=rzp_sub["id"],
                status="created",
            )
            db.add(record)
            await db.commit()
            return {
                "mode": "subscription",
                "keyId": settings.razorpay_key_id.strip(),
                "orderRecordId": order_record_id,
                "razorpaySubscriptionId": rzp_sub["id"],
                "amountPaise": amount_paise,
                "currency": "INR",
                "planName": spec.name,
                "description": f"{spec.name} ({payload.billingCycle} subscription)",
                "prefillEmail": user.email or "",
            }

        rzp_order = await razorpay_create_order(
            amount_paise=amount_paise,
            receipt=f"ed_{order_record_id.replace('-', '')[:24]}",
            notes=notes,
        )
        record = BillingOrderRecord(
            id=order_record_id,
            user_id=user.id,
            plan_id=payload.planId,
            purchase_mode=payload.purchaseMode,
            billing_cycle=payload.billingCycle,
            amount_paise=amount_paise,
            currency="INR",
            razorpay_order_id=rzp_order["id"],
            status="created",
        )
        db.add(record)
        await db.commit()
        return {
            "mode": "order",
            "keyId": settings.razorpay_key_id.strip(),
            "orderRecordId": order_record_id,
            "order_id": rzp_order["id"],
            "razorpayOrderId": rzp_order["id"],
            "amountPaise": amount_paise,
            "amount": amount_paise,
            "currency": "INR",
            "planName": spec.name,
            "description": spec.name if payload.purchaseMode == "addon" else f"{spec.name} ({payload.billingCycle})",
            "prefillEmail": user.email or "",
        }
    except HTTPException:
        raise
    except RazorpayAuthError as exc:
        logger.exception("Razorpay authentication failed")
        raise HTTPException(
            status_code=401,
            detail={
                "code": "RAZORPAY_AUTH_FAILED",
                "error_message": f"Razorpay authentication failed. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET: {exc}",
            },
        )
    except Exception as exc:
        logger.exception("Razorpay checkout creation failed")
        raise HTTPException(
            status_code=500,
            detail={
                "code": "RAZORPAY_ERROR",
                "error_message": f"Could not create Razorpay checkout session: {exc}",
            },
        )


@app.post("/api/billing/verify", response_model=BillingStatusResponse)
async def verify_billing_payment(
    payload: BillingVerifyRequest,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not is_razorpay_configured():
        raise HTTPException(status_code=503, detail="Razorpay is not configured.")

    if not payload.orderRecordId.strip() or not payload.razorpayPaymentId.strip() or not payload.razorpaySignature.strip():
        raise HTTPException(
            status_code=400,
            detail="Missing required payment verification fields.",
        )

    order = await db.scalar(
        select(BillingOrderRecord).where(
            BillingOrderRecord.id == payload.orderRecordId,
            BillingOrderRecord.user_id == user.id,
        )
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    if order.purchase_mode == "subscription":
        sub_id = payload.razorpaySubscriptionId or order.razorpay_subscription_id or ""
        if not sub_id or not verify_subscription_signature(
            sub_id, payload.razorpayPaymentId, payload.razorpaySignature
        ):
            raise HTTPException(status_code=400, detail="Invalid Razorpay subscription signature.")
    else:
        ord_id = payload.razorpayOrderId or order.razorpay_order_id or ""
        if not ord_id or not verify_order_signature(
            ord_id, payload.razorpayPaymentId, payload.razorpaySignature
        ):
            raise HTTPException(status_code=400, detail="Invalid Razorpay payment signature.")

    usage = await apply_entitlement_for_order(db, order, payload.razorpayPaymentId)
    orders = (
        await db.scalars(
            select(BillingOrderRecord)
            .where(BillingOrderRecord.user_id == user.id)
            .order_by(desc(BillingOrderRecord.created_at))
            .limit(10)
        )
    ).all()
    redeemed_promos = await list_redeemed_promos(db, user.id)
    return _serialize_billing_status(usage, list(orders), redeemed_promos)


@app.post("/api/billing/cancel", response_model=BillingStatusResponse)
async def cancel_billing_subscription(
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    usage = await ensure_usage_record(db, user.id)
    if not usage.razorpay_subscription_id or usage.subscription_status != "active":
        raise HTTPException(status_code=400, detail="No active recurring subscription to cancel.")

    if is_razorpay_configured():
        try:
            await razorpay_cancel_subscription(usage.razorpay_subscription_id)
        except Exception as exc:
            logger.exception("Failed to cancel Razorpay subscription")
            raise HTTPException(
                status_code=502,
                detail=f"Could not cancel subscription with Razorpay: {exc}",
            )

    usage.subscription_status = "cancelled"
    await db.commit()
    await db.refresh(usage)

    orders = (
        await db.scalars(
            select(BillingOrderRecord)
            .where(BillingOrderRecord.user_id == user.id)
            .order_by(desc(BillingOrderRecord.created_at))
            .limit(10)
        )
    ).all()
    redeemed_promos = await list_redeemed_promos(db, user.id)
    return _serialize_billing_status(usage, list(orders), redeemed_promos)


@app.post("/api/billing/webhook")
async def razorpay_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    raw_body = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")
    if not verify_webhook_signature(raw_body, signature):
        raise HTTPException(status_code=400, detail="Invalid webhook signature.")

    try:
        event = json.loads(raw_body.decode("utf-8"))
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid JSON payload.")

    event_type = str(event.get("event") or "")
    event_id = (
        request.headers.get("X-Razorpay-Event-Id")
        or str(event.get("id") or "")
        or f"{event_type}:{uuid.uuid4().hex}"
    )

    if await db.get(WebhookEventRecord, event_id):
        return {"ok": True, "deduped": True}

    db.add(WebhookEventRecord(id=event_id, event_type=event_type))
    await db.commit()

    payload_obj = event.get("payload") or {}
    payment_entity = (payload_obj.get("payment") or {}).get("entity") or {}
    order_entity = (payload_obj.get("order") or {}).get("entity") or {}
    sub_entity = (payload_obj.get("subscription") or {}).get("entity") or {}

    rzp_order_id = order_entity.get("id") or payment_entity.get("order_id")
    rzp_sub_id = sub_entity.get("id") or payment_entity.get("subscription_id")
    rzp_payment_id = payment_entity.get("id")

    order = await find_order_for_webhook(
        db, order_id=rzp_order_id, subscription_id=rzp_sub_id
    )
    if not order:
        return {"ok": True, "ignored": True}

    if event_type in {"order.paid", "payment.captured", "subscription.activated"}:
        await apply_entitlement_for_order(db, order, rzp_payment_id)
    elif event_type == "subscription.charged":
        await apply_entitlement_for_order(db, order, rzp_payment_id, is_renewal=True)
    elif event_type in {"subscription.cancelled", "subscription.completed"}:
        usage = await ensure_usage_record(db, order.user_id)
        usage.subscription_status = "cancelled"
        await db.commit()
    elif event_type in {"subscription.halted", "subscription.pending"}:
        usage = await ensure_usage_record(db, order.user_id)
        usage.subscription_status = "past_due"
        await db.commit()

    return {"ok": True}


@app.get("/api/projects")
async def list_projects(
    response: Response,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    response.headers["Cache-Control"] = "private, no-store"
    await _purge_expired_projects(db)
    now = datetime.now(timezone.utc)
    rows = (
        await db.scalars(
            select(ProjectRecord)
            .where(ProjectRecord.user_id == user.id)
            .order_by(
                desc(ProjectRecord.updated_at),
                desc(ProjectRecord.created_at),
            )
        )
    ).all()
    results = []
    for r in rows:
        exp = _project_expires_at(r)
        if exp <= now:
            continue
        thumb_file = UPLOADS_DIR / "thumbs" / f"{r.id}.jpg"
        aspect = "1:1" if r.media_type == "audio" else "9:16"
        if r.data_json:
            try:
                parsed = json.loads(r.data_json)
                aspect = parsed.get("styleConfig", {}).get("aspectRatio") or aspect
            except Exception:
                pass
        created_utc = _as_utc(r.created_at)
        updated_utc = _as_utc(r.updated_at)
        results.append(
            {
                "projectId": r.id,
                "title": r.title,
                "mediaType": r.media_type,
                "duration": r.duration,
                "language": r.language,
                "scriptMode": r.script_mode,
                "status": r.status,
                "step": r.step,
                "progress": r.progress,
                "createdAt": created_utc.isoformat() if created_utc else None,
                "updatedAt": updated_utc.isoformat() if updated_utc else None,
                "expiresAt": exp.isoformat(),
                "retentionDays": int(settings.project_retention_days),
                "thumbnailUrl": f"/uploads/thumbs/{r.id}.jpg" if thumb_file.exists() else None,
                "aspectRatio": aspect,
            }
        )
    return results


@app.post("/api/projects", response_model=JobStatusResponse)
async def create_project(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    language: str = Form("auto"),
    scriptMode: Literal["original", "romanized", "translated"] = Form("romanized"),
    targetLanguage: Optional[str] = Form(None),
    title: Optional[str] = Form(None),
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext in ALLOWED_VIDEO_EXTS:
        media_type = "video"
    elif ext in ALLOWED_AUDIO_EXTS:
        media_type = "audio"
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{ext}'. Allowed: .mp4, .mov, .webm, .mp3, .wav",
        )

    usage = await ensure_usage_record(db, user.id)
    await rate_limiter.check("project_create", user.id, db)
    await check_daily_usage_limit(db, user.id, "project")
    minutes_limit = float(usage.minutes_limit or settings.free_tier_minutes)
    minutes_used = float(usage.minutes_used or 0.0)
    remaining_min = max(0.0, minutes_limit - minutes_used)
    if remaining_min <= 0.0:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "QUOTA_EXCEEDED",
                "error_message": (
                    f"You have used all {minutes_limit:.0f} caption minutes on your "
                    "current plan. Upgrade on /pricing to keep creating."
                ),
                "minutesUsed": round(minutes_used, 2),
                "minutesLimit": minutes_limit,
                "remainingMinutes": 0.0,
            },
        )

    project_id = str(uuid.uuid4())
    safe_filename = f"{project_id}{ext}"
    dest_path = UPLOADS_DIR / safe_filename

    with dest_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Probe duration before queuing so over-limit clips never consume transcription credits
    probed_duration = 0.0
    try:
        probe = await probe_media(dest_path)
        probed_duration = max(0.0, float(probe.get("duration") or 0.0))
    except Exception:
        logger.warning("Could not pre-probe upload duration for %s", project_id)

    clip_min = probed_duration / 60.0
    if probed_duration > 0.0:
        try:
            await check_daily_usage_limit(db, user.id, "project", additional_minutes=clip_min)
        except HTTPException:
            try:
                dest_path.unlink(missing_ok=True)
            except OSError:
                pass
            raise
    if probed_duration > 0.0 and clip_min > remaining_min + 0.08:
        try:
            dest_path.unlink(missing_ok=True)
        except OSError:
            pass
        raise HTTPException(
            status_code=402,
            detail={
                "code": "QUOTA_EXCEEDED",
                "error_message": (
                    f"This clip is {clip_min:.1f} min, but you have {remaining_min:.1f} "
                    "caption min remaining. Upgrade your plan to process it."
                ),
                "clipMinutes": round(clip_min, 2),
                "remainingMinutes": round(remaining_min, 2),
                "minutesLimit": minutes_limit,
            },
        )

    project_title = title or Path(file.filename or "Untitled").stem
    now_utc = datetime.now(timezone.utc)
    record = ProjectRecord(
        id=project_id,
        user_id=user.id,
        title=project_title,
        media_type=media_type,
        media_filename=safe_filename,
        media_url=f"/uploads/{safe_filename}",
        duration=probed_duration,
        language=language,
        script_mode=scriptMode,
        target_language=targetLanguage,
        status="queued",
        step="Queued",
        progress=5,
        created_at=now_utc,
        updated_at=now_utc,
        expires_at=now_utc + timedelta(days=int(settings.project_retention_days)),
    )
    db.add(record)
    await db.commit()
    await record_daily_usage(db, user.id, projects=1, minutes=clip_min)

    background_tasks.add_task(process_project_pipeline, project_id)
    return JobStatusResponse(
        projectId=project_id,
        status="queued",
        step="Queued",
        progress=5,
    )


@app.get("/api/projects/{project_id}/status", response_model=JobStatusResponse)
async def get_project_status(
    project_id: str,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = await _require_project(db, project_id, user)
    return JobStatusResponse(
        projectId=rec.id,
        status=rec.status,  # type: ignore[arg-type]
        step=rec.step,
        progress=rec.progress,
        error=rec.error,
    )


@app.get("/api/projects/{project_id}", response_model=ProjectData)
async def get_project(
    project_id: str,
    response: Response,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    response.headers["Cache-Control"] = "private, no-store"
    rec = await _require_project(db, project_id, user)
    if _project_expires_at(rec) <= datetime.now(timezone.utc):
        fname = rec.media_filename
        await db.delete(rec)
        await db.commit()
        _delete_project_files(project_id, fname)
        raise HTTPException(
            status_code=410,
            detail="This project expired after 10 days and was removed.",
        )
    if rec.status != "ready":
        raise HTTPException(status_code=409, detail=f"Project is {rec.status} ({rec.step})")
    if rec.expires_at is None:
        rec.expires_at = _project_expires_at(rec)
    rec.updated_at = datetime.now(timezone.utc)
    await db.commit()
    return _attach_project_timestamps(ProjectData.model_validate_json(rec.data_json), rec)


@app.delete("/api/projects/{project_id}")
async def delete_project(
    project_id: str,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = await _require_project(db, project_id, user)

    media_filename = rec.media_filename
    await db.delete(rec)
    await db.commit()
    _delete_project_files(project_id, media_filename)
    return {"ok": True, "projectId": project_id}


@app.patch("/api/projects/{project_id}", response_model=ProjectData)
async def update_project(
    project_id: str,
    payload: ProjectUpdatePayload,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = await _require_project(db, project_id, user)
    data = ProjectData.model_validate_json(rec.data_json)

    if payload.title is not None:
        data.title = payload.title
        rec.title = payload.title
    if payload.words is not None:
        data.words = payload.words
    if payload.silences is not None:
        data.silences = payload.silences
    if payload.styleConfig is not None:
        data.styleConfig = payload.styleConfig

    if rec.expires_at is None:
        rec.expires_at = _project_expires_at(rec)
    rec.updated_at = datetime.now(timezone.utc)
    rec.data_json = data.model_dump_json()
    await db.commit()
    return _attach_project_timestamps(data, rec)


@app.post("/api/projects/{project_id}/reprocess-language", response_model=ProjectData)
async def reprocess_language(
    project_id: str,
    scriptMode: Literal["original", "romanized", "translated"] = Query(...),
    targetLanguage: Optional[str] = Query(None),
    sourceLanguage: Optional[str] = Query(None),
    forceRetranscribe: bool = Query(False),
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = await _require_project(db, project_id, user)
    data = ProjectData.model_validate_json(rec.data_json)

    requested_lang = (sourceLanguage or data.language or "auto").strip().lower()
    # Map romanized shorthand presets (hinglish/telugish/tanglish/kannadish/manglish) cleanly
    alias_base = {
        "hinglish": "hindi",
        "telugish": "telugu",
        "tanglish": "tamil",
        "kannadish": "kannada",
        "manglish": "malayalam",
    }
    effective_source = alias_base.get(requested_lang, requested_lang)
    effective_script = scriptMode
    if requested_lang in alias_base and scriptMode == "original":
        effective_script = "romanized"

    # If the user explicitly changed the spoken language (or requested forceRetranscribe) and
    # the source media exists on disk, re-transcribe from scratch in the chosen language!
    prev_lang = (data.language or "").strip().lower()
    should_retranscribe = forceRetranscribe or (
        sourceLanguage is not None
        and effective_source != "auto"
        and effective_source != prev_lang
    )
    input_path = UPLOADS_DIR / rec.media_filename
    if should_retranscribe and input_path.exists():
        wav_path = TEMP_DIR / f"{project_id}_retrans.wav"
        try:
            await extract_audio(input_path, wav_path)
            silences = await detect_silences(wav_path, data.duration)
            detected_lang, fresh_words = await transcribe_audio(
                wav_path, data.duration, effective_source, silences=silences
            )
            data.language = detected_lang
            rec.language = detected_lang
            data.silences = silences
            formatted_words = await transliterate_or_translate_words(
                fresh_words, detected_lang, effective_script, targetLanguage
            )
            data.words = await detect_auto_trim_cuts(formatted_words)
        finally:
            wav_path.unlink(missing_ok=True)
    else:
        if sourceLanguage and effective_source != "auto":
            data.language = effective_source
            rec.language = effective_source
        data.words = await transliterate_or_translate_words(
            data.words, data.language, effective_script, targetLanguage
        )

    data.scriptMode = effective_script
    data.targetLanguage = targetLanguage
    if rec.expires_at is None:
        rec.expires_at = _project_expires_at(rec)
    rec.updated_at = datetime.now(timezone.utc)
    rec.script_mode = effective_script
    rec.target_language = targetLanguage
    rec.data_json = data.model_dump_json()
    await db.commit()
    return _attach_project_timestamps(data, rec)


@app.post("/api/projects/{project_id}/restore-media")
async def restore_project_media(
    project_id: str,
    file: UploadFile = File(...),
    dataJson: Optional[str] = Form(None),
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Restore an uploaded media file after an ephemeral container reset."""
    rec = await _claimable_project(db, project_id, user)
    ext = Path(file.filename or ".mp4").suffix.lower()
    if ext not in ALLOWED_VIDEO_EXTS and ext not in ALLOWED_AUDIO_EXTS:
        ext = ".mp4"
    media_type = "audio" if ext in ALLOWED_AUDIO_EXTS else "video"
    safe_filename = f"{project_id}{ext}"
    dest_path = UPLOADS_DIR / safe_filename
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    with dest_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    media_url = f"/uploads/{safe_filename}"
    if rec:
        rec.media_filename = safe_filename
        rec.media_url = media_url
        if dataJson:
            try:
                parsed = ProjectData.model_validate_json(dataJson)
                parsed.mediaUrl = media_url
                rec.data_json = parsed.model_dump_json()
            except Exception:
                pass
        rec.updated_at = datetime.now(timezone.utc)
        await db.commit()
    elif dataJson:
        try:
            parsed = ProjectData.model_validate_json(dataJson)
            parsed.mediaUrl = media_url
            now_utc = datetime.now(timezone.utc)
            created_utc = now_utc
            if parsed.createdAt:
                try:
                    created_utc = _as_utc(datetime.fromisoformat(parsed.createdAt.replace("Z", "+00:00"))) or now_utc
                except ValueError:
                    created_utc = now_utc
            expires_utc = created_utc + timedelta(days=int(settings.project_retention_days))
            if parsed.expiresAt:
                try:
                    expires_utc = _as_utc(datetime.fromisoformat(parsed.expiresAt.replace("Z", "+00:00"))) or expires_utc
                except ValueError:
                    pass
            db.add(
                ProjectRecord(
                    id=project_id,
                    user_id=user.id,
                    title=parsed.title,
                    media_type=parsed.mediaType or media_type,
                    media_filename=safe_filename,
                    media_url=media_url,
                    duration=parsed.duration,
                    language=parsed.language,
                    script_mode=parsed.scriptMode,
                    target_language=parsed.targetLanguage,
                    data_json=parsed.model_dump_json(),
                    status="ready",
                    step="Ready",
                    progress=100,
                    created_at=created_utc,
                    updated_at=now_utc,
                    expires_at=expires_utc,
                )
            )
            await db.commit()
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Invalid project snapshot: {exc}")

    return {"ok": True, "mediaUrl": media_url}


@app.post("/api/projects/{project_id}/export/video", response_model=ExportResponse)
async def export_video(
    project_id: str,
    payload: ExportVideoRequest,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = await _find_project(db, project_id, user)
    if not rec:
        raise HTTPException(
            status_code=410,
            detail={
                "code": "MEDIA_EXPIRED",
                "error_message": "Server storage reset after container sleep. Please re-upload your media file to export.",
            },
        )
    data = ProjectData.model_validate_json(rec.data_json)

    words = payload.words if payload.words is not None else data.words
    silences = payload.silences if payload.silences is not None else data.silences
    style = payload.styleConfig if payload.styleConfig is not None else data.styleConfig
    style = style.model_copy(
        update={
            "aspectRatio": payload.aspectRatio,
            "canvasBg": payload.canvasBg,
        }
    )

    input_path = UPLOADS_DIR / rec.media_filename
    if not input_path.exists() or not input_path.is_file():
        raise HTTPException(
            status_code=410,
            detail={
                "code": "MEDIA_EXPIRED",
                "error_message": "Uploaded media file was cleared after container restart. Re-upload to continue export.",
            },
        )
    await rate_limiter.check("project_export", user.id, db)
    await check_daily_usage_limit(db, user.id, "export")
    await record_daily_usage(db, user.id, exports=1)
    export_filename = f"eternaldraft-{project_id[:8]}-{uuid.uuid4().hex[:6]}.mp4"
    output_path = EXPORTS_DIR / export_filename

    try:
        if payload.renderMode == "fast_ass":
            trimmed_duration = await export_burned_mp4(
                input_path=input_path,
                media_type=data.mediaType,
                duration=data.duration,
                output_path=output_path,
                temp_dir=TEMP_DIR,
                words=words,
                silences=silences,
                style=style,
                apply_auto_trim=payload.applyAutoTrim,
                resolution=payload.resolution,
                enhance_colors=payload.enhanceColors,
            )
        else:
            trimmed_duration = await export_remotion_mp4(
                input_path=input_path,
                media_type=data.mediaType,
                duration=data.duration,
                output_path=output_path,
                temp_dir=TEMP_DIR,
                words=words,
                silences=silences,
                style=style,
                apply_auto_trim=payload.applyAutoTrim,
                resolution=payload.resolution,
                enhance_colors=payload.enhanceColors,
            )
    except Exception as exc:
        raise HTTPException(status_code=500, detail={"error_message": str(exc)})

    return ExportResponse(
        exportUrl=f"/api/exports/{export_filename}",
        filename=export_filename,
        durationAfterTrim=trimmed_duration,
    )


EXPORT_JOBS: dict[str, dict] = {}
EXPORT_CANCEL_EVENTS: dict[str, asyncio.Event] = {}
EXPORT_JOB_OWNERS: dict[str, str] = {}


def _sanitize_download_name(title: str) -> str:
    cleaned = "".join(ch if ch.isalnum() or ch in ("-", "_", " ") else "_" for ch in (title or "video"))
    cleaned = "-".join(cleaned.strip().split()) or "video"
    return f"{cleaned}-eternalDraft.mp4"


async def _run_export_job(
    job_id: str,
    project_id: str,
    data: ProjectData,
    input_path: Path,
    output_path: Path,
    export_filename: str,
    download_name: str,
    words: list,
    silences: list,
    style: StyleConfig,
    payload: ExportVideoRequest,
) -> None:
    t0 = time.perf_counter()
    cancel_event = EXPORT_CANCEL_EVENTS[job_id]

    def _on_progress(patch: dict) -> None:
        job = EXPORT_JOBS.get(job_id)
        if not job or job.get("status") == "cancelled":
            return
        job.update(patch)

    try:
        if payload.renderMode == "fast_ass":
            _on_progress({"status": "compositing", "percent": 35, "etaSeconds": 4})
            trimmed_duration = await export_burned_mp4(
                input_path=input_path,
                media_type=data.mediaType,
                duration=data.duration,
                output_path=output_path,
                temp_dir=TEMP_DIR,
                words=words,
                silences=silences,
                style=style,
                apply_auto_trim=payload.applyAutoTrim,
                resolution=payload.resolution,
                enhance_colors=payload.enhanceColors,
            )
        else:
            trimmed_duration = await export_remotion_mp4(
                input_path=input_path,
                media_type=data.mediaType,
                duration=data.duration,
                output_path=output_path,
                temp_dir=TEMP_DIR,
                words=words,
                silences=silences,
                style=style,
                apply_auto_trim=payload.applyAutoTrim,
                resolution=payload.resolution,
                enhance_colors=payload.enhanceColors,
                progress_cb=_on_progress,
                cancel_event=cancel_event,
            )

        if cancel_event.is_set():
            EXPORT_JOBS[job_id]["status"] = "cancelled"
            return

        probed = await probe_media(output_path)
        w = int(probed.get("width") or 0)
        h = int(probed.get("height") or 0)
        if not w or not h:
            w, h = get_target_dimensions(style.aspectRatio, payload.resolution)

        file_size = output_path.stat().st_size if output_path.exists() else 0
        elapsed = round(time.perf_counter() - t0, 1)
        EXPORT_JOBS[job_id].update({
            "status": "completed",
            "percent": 100,
            "etaSeconds": 0,
            "width": w,
            "height": h,
            "durationSeconds": round(float(probed.get("duration") or trimmed_duration), 1),
            "fileSizeBytes": file_size,
            "elapsedSeconds": elapsed,
            "downloadUrl": f"/api/exports/{export_filename}?name={download_name}",
            "filename": download_name,
        })
    except asyncio.CancelledError:
        EXPORT_JOBS[job_id]["status"] = "cancelled"
    except Exception as exc:
        if cancel_event.is_set():
            EXPORT_JOBS[job_id]["status"] = "cancelled"
        else:
            EXPORT_JOBS[job_id].update({
                "status": "failed",
                "error": str(exc),
            })


@app.post("/api/export-with-media", response_model=ExportStartResponse)
async def export_with_media(
    file: UploadFile = File(...),
    payloadJson: str = Form(...),
    projectId: Optional[str] = Form(None),
    title: str = Form("video"),
    duration: float = Form(0.0),
    mediaType: Literal["video", "audio"] = Form("video"),
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Self-healing multipart export: accepts the browser-cached media Blob directly when /tmp was reset."""
    try:
        payload = ExportVideoRequest.model_validate_json(payloadJson)
    except Exception as exc:
        raise HTTPException(status_code=400, detail={"error_message": f"Invalid export payload: {exc}"})

    if projectId:
        await _claimable_project(db, projectId, user)
    await rate_limiter.check("project_export", user.id, db)
    await check_daily_usage_limit(db, user.id, "export")
    await record_daily_usage(db, user.id, exports=1)
    pid = projectId or str(uuid.uuid4())
    ext = Path(file.filename or ".mp4").suffix.lower()
    if ext not in ALLOWED_VIDEO_EXTS and ext not in ALLOWED_AUDIO_EXTS:
        ext = ".wav" if mediaType == "audio" else ".mp4"
    safe_filename = f"{pid}{ext}"
    input_path = UPLOADS_DIR / safe_filename
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    with input_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    probed_dur = duration
    if probed_dur <= 0:
        try:
            probed_dur = float((await probe_media(input_path)).get("duration") or 1.0)
        except Exception:
            probed_dur = 1.0

    words = payload.words or []
    silences = payload.silences or []
    style = (payload.styleConfig or StyleConfig()).model_copy(
        update={"aspectRatio": payload.aspectRatio, "canvasBg": payload.canvasBg}
    )
    data = ProjectData(
        projectId=pid,
        title=title,
        mediaType=mediaType,
        mediaUrl=f"/uploads/{safe_filename}",
        duration=probed_dur,
        language="auto",
        scriptMode="original",
        words=words,
        silences=silences,
        styleConfig=style,
    )

    export_filename = f"eternaldraft-{pid[:8]}-{uuid.uuid4().hex[:6]}.mp4"
    output_path = EXPORTS_DIR / export_filename
    download_name = _sanitize_download_name(title)
    job_id = uuid.uuid4().hex[:12]
    total_frames = max(30, int(round(max(0.5, probed_dur) * 30)))
    EXPORT_JOB_OWNERS[job_id] = user.id
    EXPORT_CANCEL_EVENTS[job_id] = asyncio.Event()
    EXPORT_JOBS[job_id] = {
        "jobId": job_id,
        "status": "rendering",
        "currentFrame": 0,
        "totalFrames": total_frames,
        "percent": 0,
        "renderFps": 0,
        "etaSeconds": 0,
        "width": 0,
        "height": 0,
        "durationSeconds": 0.0,
        "fileSizeBytes": 0,
        "elapsedSeconds": 0.0,
        "downloadUrl": None,
        "filename": download_name,
        "error": None,
    }
    asyncio.create_task(
        _run_export_job(
            job_id=job_id,
            project_id=pid,
            data=data,
            input_path=input_path,
            output_path=output_path,
            export_filename=export_filename,
            download_name=download_name,
            words=words,
            silences=silences,
            style=style,
            payload=payload,
        )
    )
    return ExportStartResponse(jobId=job_id)


@app.post("/api/projects/{project_id}/export/start", response_model=ExportStartResponse)
async def start_export_video(
    project_id: str,
    payload: ExportVideoRequest,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = await _find_project(db, project_id, user)
    if not rec:
        raise HTTPException(
            status_code=410,
            detail={
                "code": "MEDIA_EXPIRED",
                "error_message": "Server storage reset after container sleep. Please re-upload your media file to export.",
            },
        )
    data = ProjectData.model_validate_json(rec.data_json)

    words = payload.words if payload.words is not None else data.words
    silences = payload.silences if payload.silences is not None else data.silences
    style = payload.styleConfig if payload.styleConfig is not None else data.styleConfig
    style = style.model_copy(
        update={
            "aspectRatio": payload.aspectRatio,
            "canvasBg": payload.canvasBg,
        }
    )

    input_path = UPLOADS_DIR / rec.media_filename
    if not input_path.exists() or not input_path.is_file():
        raise HTTPException(
            status_code=410,
            detail={
                "code": "MEDIA_EXPIRED",
                "error_message": "Uploaded media file was cleared after container restart. Re-upload to continue export.",
            },
        )
    await rate_limiter.check("project_export", user.id, db)
    await check_daily_usage_limit(db, user.id, "export")
    await record_daily_usage(db, user.id, exports=1)
    export_filename = f"eternaldraft-{project_id[:8]}-{uuid.uuid4().hex[:6]}.mp4"
    output_path = EXPORTS_DIR / export_filename
    download_name = _sanitize_download_name(data.title)

    job_id = uuid.uuid4().hex[:12]
    total_frames = max(30, int(round(max(0.5, data.duration) * 30)))
    EXPORT_JOB_OWNERS[job_id] = user.id
    EXPORT_CANCEL_EVENTS[job_id] = asyncio.Event()
    EXPORT_JOBS[job_id] = {
        "jobId": job_id,
        "status": "rendering",
        "currentFrame": 0,
        "totalFrames": total_frames,
        "percent": 0,
        "renderFps": 0,
        "etaSeconds": 0,
        "width": 0,
        "height": 0,
        "durationSeconds": 0.0,
        "fileSizeBytes": 0,
        "elapsedSeconds": 0.0,
        "downloadUrl": None,
        "filename": download_name,
        "error": None,
    }

    asyncio.create_task(
        _run_export_job(
            job_id=job_id,
            project_id=project_id,
            data=data,
            input_path=input_path,
            output_path=output_path,
            export_filename=export_filename,
            download_name=download_name,
            words=words,
            silences=silences,
            style=style,
            payload=payload,
        )
    )
    return ExportStartResponse(jobId=job_id)


@app.get("/api/export/status/{job_id}", response_model=ExportStatusResponse)
async def get_export_status(job_id: str, user: AuthUser = Depends(get_current_user)):
    job = EXPORT_JOBS.get(job_id)
    if not job or EXPORT_JOB_OWNERS.get(job_id) != user.id:
        raise HTTPException(status_code=404, detail="Export job not found")
    return ExportStatusResponse(**job)


@app.post("/api/export/cancel/{job_id}")
async def cancel_export(job_id: str, user: AuthUser = Depends(get_current_user)):
    ev = EXPORT_CANCEL_EVENTS.get(job_id)
    job = EXPORT_JOBS.get(job_id)
    if not ev or not job or EXPORT_JOB_OWNERS.get(job_id) != user.id:
        raise HTTPException(status_code=404, detail="Export job not found")
    ev.set()
    job["status"] = "cancelled"
    return {"ok": True}


@app.get("/api/exports/{filename}")
async def download_exported_file(
    filename: str,
    name: Optional[str] = Query(None),
):
    safe_file = Path(filename).name
    file_path = EXPORTS_DIR / safe_file
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Exported file not found")

    clean_download_name = Path(name).name if name else safe_file
    if not clean_download_name.lower().endswith(".mp4"):
        clean_download_name = f"{clean_download_name}.mp4"

    return FileResponse(
        path=file_path,
        media_type="application/octet-stream",
        filename=clean_download_name,
        headers={
            "Content-Disposition": f'attachment; filename="{clean_download_name}"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


@app.get("/api/projects/{project_id}/export/subtitles")
async def export_subtitles(
    project_id: str,
    format: Literal["srt", "vtt"] = Query("srt"),
    applyAutoTrim: bool = Query(True),
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = await _require_project(db, project_id, user)
    data = ProjectData.model_validate_json(rec.data_json)

    if format == "vtt":
        content = generate_vtt(
            data.words,
            data.silences,
            data.duration,
            data.styleConfig.wordsPerLine,
            data.styleConfig.textTransform,
            applyAutoTrim,
        )
        media_type = "text/vtt"
        ext = "vtt"
    else:
        content = generate_srt(
            data.words,
            data.silences,
            data.duration,
            data.styleConfig.wordsPerLine,
            data.styleConfig.textTransform,
            applyAutoTrim,
        )
        media_type = "application/x-subrip"
        ext = "srt"

    cleaned_title = "".join(ch if ch.isalnum() or ch in ("-", "_", " ") else "_" for ch in (data.title or "subtitles"))
    cleaned_title = "-".join(cleaned_title.strip().split()) or "subtitles"
    filename = f"{cleaned_title}-eternalDraft.{ext}"
    return PlainTextResponse(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
