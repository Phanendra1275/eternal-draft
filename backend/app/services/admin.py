"""Admin analytics, daily limits, rate limiting, and system/database health services."""
from __future__ import annotations

import ctypes
import os
import platform
import shutil
import sys
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Literal

from fastapi import Depends, HTTPException
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import AuthUser, get_current_user
from app.config import BASE_DIR, EXPORTS_DIR, TEMP_DIR, UPLOADS_DIR, settings
from app.database import (
    AsyncSessionLocal,
    BillingOrderRecord,
    DailyUsageMetricRecord,
    ProjectRecord,
    PromoRedemptionRecord,
    RateLimitRuleRecord,
    SystemSettingsRecord,
    UsageRecord,
    WebhookEventRecord,
)
from app.services.billing import PLAN_CATALOG, is_razorpay_configured
from app.services.media import get_container_memory_mb

SERVER_STARTED_MONOTONIC = time.monotonic()
SERVER_STARTED_AT = datetime.now(timezone.utc)

SUBSCRIPTION_PLAN_IDS = {"editor", "editor_pro", "editor_max"}
ONE_TIME_PLAN_IDS = {"feel_it", "week_pass"}

DEFAULT_RATE_LIMIT_RULES: tuple[dict[str, Any], ...] = (
    {
        "rule_key": "api_general",
        "label": "General API",
        "description": "Global per-IP sliding window across standard API requests",
        "max_requests": 120,
        "window_seconds": 60,
        "enabled": True,
    },
    {
        "rule_key": "project_create",
        "label": "Project Upload",
        "description": "New media uploads and AI caption jobs per user",
        "max_requests": 10,
        "window_seconds": 60,
        "enabled": True,
    },
    {
        "rule_key": "project_export",
        "label": "Video Export",
        "description": "Server video export requests per user",
        "max_requests": 15,
        "window_seconds": 60,
        "enabled": True,
    },
    {
        "rule_key": "billing_checkout",
        "label": "Billing Checkout",
        "description": "Razorpay order and subscription creation per user",
        "max_requests": 10,
        "window_seconds": 60,
        "enabled": True,
    },
    {
        "rule_key": "promo_redeem",
        "label": "Promo Code Redeem",
        "description": "Promo code validation attempts per user",
        "max_requests": 8,
        "window_seconds": 60,
        "enabled": True,
    },
    {
        "rule_key": "support_chat",
        "label": "Help Chatbot",
        "description": "Public product assistant messages per IP",
        "max_requests": 25,
        "window_seconds": 60,
        "enabled": True,
    },
)


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def get_admin_email_set() -> set[str]:
    raw = os.getenv("ADMIN_EMAILS") if os.getenv("ADMIN_EMAILS") is not None else settings.admin_emails
    return {item.strip().lower() for item in (raw or "").split(",") if item.strip()}


def is_admin_email(email: str | None) -> bool:
    if not email:
        return False
    allowed = get_admin_email_set()
    if not allowed:
        return False
    return email.strip().lower() in allowed


async def require_admin(user: AuthUser = Depends(get_current_user)) -> AuthUser:
    """Fail-closed admin guard backed strictly by ADMIN_EMAILS."""
    allowed = get_admin_email_set()
    if not allowed:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "ADMIN_NOT_CONFIGURED",
                "error_message": "Admin access is disabled until ADMIN_EMAILS is configured on the server.",
            },
        )
    if not is_admin_email(user.email):
        raise HTTPException(
            status_code=403,
            detail={
                "code": "ADMIN_FORBIDDEN",
                "error_message": "You do not have permission to access the admin panel.",
            },
        )
    return user


def classify_plan_tier(usage: UsageRecord | None, now: datetime | None = None) -> Literal["free", "subscription"]:
    """Return 'subscription' for active paid subscription/paid tiers; otherwise 'free'."""
    if usage is None:
        return "free"
    now = now or datetime.now(timezone.utc)
    plan_id = (usage.plan_id or "free").strip().lower()
    sub_status = (usage.subscription_status or "inactive").strip().lower()
    period_end = _as_utc(usage.current_period_end)
    period_active = period_end is None or period_end > now

    if sub_status == "active" and plan_id != "free" and period_active:
        return "subscription"
    if plan_id in SUBSCRIPTION_PLAN_IDS and period_active:
        return "subscription"
    if plan_id == "week_pass" and period_active:
        return "subscription"
    return "free"


async def get_or_create_system_settings(db: AsyncSession) -> SystemSettingsRecord:
    rec = await db.get(SystemSettingsRecord, "default")
    if rec:
        return rec
    rec = SystemSettingsRecord(id="default")
    db.add(rec)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
    rec = await db.get(SystemSettingsRecord, "default")
    assert rec is not None
    return rec


async def ensure_default_rate_limit_rules(db: AsyncSession) -> list[RateLimitRuleRecord]:
    existing_rows = (await db.scalars(select(RateLimitRuleRecord))).all()
    existing_keys = {row.rule_key for row in existing_rows}
    added = False
    for spec in DEFAULT_RATE_LIMIT_RULES:
        if spec["rule_key"] not in existing_keys:
            db.add(RateLimitRuleRecord(**spec))
            added = True
    if added:
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()
    rows = (
        await db.scalars(select(RateLimitRuleRecord).order_by(RateLimitRuleRecord.rule_key))
    ).all()
    return list(rows)


class SlidingWindowRateLimiter:
    """In-memory sliding-window rate limiter synchronized with DB rules."""

    def __init__(self) -> None:
        self._events: dict[tuple[str, str], deque[float]] = defaultdict(deque)
        self._blocked_counts: dict[str, int] = defaultdict(int)
        self._rules_cache: dict[str, dict[str, Any]] = {
            spec["rule_key"]: {
                "rule_key": spec["rule_key"],
                "label": spec["label"],
                "description": spec["description"],
                "max_requests": spec["max_requests"],
                "window_seconds": spec["window_seconds"],
                "enabled": spec["enabled"],
                "updated_at": None,
                "updated_by": None,
            }
            for spec in DEFAULT_RATE_LIMIT_RULES
        }
        self._cache_expires_at = 0.0
        self._last_gc = 0.0

    def update_cache(self, rows: list[RateLimitRuleRecord]) -> None:
        next_cache: dict[str, dict[str, Any]] = {}
        for r in rows:
            next_cache[r.rule_key] = {
                "rule_key": r.rule_key,
                "label": r.label,
                "description": r.description,
                "max_requests": int(r.max_requests),
                "window_seconds": int(r.window_seconds),
                "enabled": bool(r.enabled),
                "updated_at": (_as_utc(r.updated_at).isoformat() if r.updated_at else None),
                "updated_by": r.updated_by,
            }
        self._rules_cache = next_cache
        self._cache_expires_at = time.monotonic() + 15.0

    async def refresh_if_stale(self, db: AsyncSession | None = None) -> None:
        if time.monotonic() < self._cache_expires_at:
            return
        try:
            if db is not None:
                rows = await ensure_default_rate_limit_rules(db)
            else:
                async with AsyncSessionLocal() as session:
                    rows = await ensure_default_rate_limit_rules(session)
            self.update_cache(rows)
        except Exception:
            self._cache_expires_at = time.monotonic() + 5.0

    def _gc(self, now: float) -> None:
        if now - self._last_gc < 60.0 and len(self._events) < 5000:
            return
        self._last_gc = now
        dead_keys: list[tuple[str, str]] = []
        for key, dq in self._events.items():
            rule = self._rules_cache.get(key[0])
            window = float(rule["window_seconds"]) if rule else 60.0
            cutoff = now - window
            while dq and dq[0] <= cutoff:
                dq.popleft()
            if not dq:
                dead_keys.append(key)
        for key in dead_keys:
            self._events.pop(key, None)

    def evaluate(self, rule_key: str, subject: str) -> tuple[bool, int, int]:
        """Return (allowed, retry_after_seconds, remaining)."""
        rule = self._rules_cache.get(rule_key)
        if not rule or not rule.get("enabled"):
            return True, 0, 999999
        max_req = max(1, int(rule["max_requests"]))
        window = max(1.0, float(rule["window_seconds"]))
        now = time.monotonic()
        self._gc(now)

        bucket_key = (rule_key, subject or "anon")
        dq = self._events[bucket_key]
        cutoff = now - window
        while dq and dq[0] <= cutoff:
            dq.popleft()

        if len(dq) >= max_req:
            self._blocked_counts[rule_key] += 1
            retry_after = max(1, int(round((dq[0] + window) - now)))
            return False, retry_after, 0

        dq.append(now)
        return True, 0, max(0, max_req - len(dq))

    async def check(self, rule_key: str, subject: str, db: AsyncSession | None = None) -> None:
        await self.refresh_if_stale(db)
        allowed, retry_after, _remaining = self.evaluate(rule_key, subject)
        if not allowed:
            rule = self._rules_cache.get(rule_key) or {}
            label = rule.get("label") or rule_key
            raise HTTPException(
                status_code=429,
                headers={"Retry-After": str(retry_after)},
                detail={
                    "code": "RATE_LIMITED",
                    "ruleKey": rule_key,
                    "retryAfter": retry_after,
                    "error_message": (
                        f"Too many {label.lower()} requests. Please wait {retry_after}s and try again."
                    ),
                },
            )

    def get_rule_stats(self, rule_key: str) -> dict[str, int]:
        now = time.monotonic()
        rule = self._rules_cache.get(rule_key)
        window = float(rule["window_seconds"]) if rule else 60.0
        cutoff = now - window
        active = 0
        for (rk, _subj), dq in self._events.items():
            if rk == rule_key and dq and dq[-1] > cutoff:
                active += 1
        return {
            "blockedCount": int(self._blocked_counts.get(rule_key, 0)),
            "activeClients": active,
        }

    def reset_stats(self) -> None:
        self._blocked_counts.clear()


rate_limiter = SlidingWindowRateLimiter()


def _today_key(now: datetime | None = None) -> str:
    return (now or datetime.now(timezone.utc)).strftime("%Y-%m-%d")


async def _get_or_create_daily_metric(
    db: AsyncSession, user_id: str, tier: str, day: str
) -> DailyUsageMetricRecord:
    pk = f"{day}:{user_id}"
    rec = await db.get(DailyUsageMetricRecord, pk)
    if rec:
        if rec.plan_tier != tier:
            rec.plan_tier = tier
        return rec
    rec = DailyUsageMetricRecord(
        id=pk,
        day=day,
        user_id=user_id,
        plan_tier=tier,
        projects_count=0,
        minutes_used=0.0,
        exports_count=0,
    )
    db.add(rec)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        rec = await db.get(DailyUsageMetricRecord, pk)
        assert rec is not None
    return rec


async def check_daily_usage_limit(
    db: AsyncSession,
    user_id: str,
    kind: Literal["project", "export"],
    additional_minutes: float = 0.0,
) -> None:
    """Enforce admin-configured daily usage caps for Free and Subscription users."""
    cfg = await get_or_create_system_settings(db)
    if not cfg.enforce_daily_limits:
        return
    usage = await db.get(UsageRecord, user_id)
    tier = classify_plan_tier(usage)
    day = _today_key()
    metric = await db.get(DailyUsageMetricRecord, f"{day}:{user_id}")
    used_projects = int(metric.projects_count) if metric else 0
    used_minutes = float(metric.minutes_used) if metric else 0.0
    used_exports = int(metric.exports_count) if metric else 0

    if tier == "subscription":
        max_projects = int(cfg.sub_daily_projects_limit)
        max_minutes = float(cfg.sub_daily_minutes_limit)
        max_exports = int(cfg.sub_daily_exports_limit)
        tier_label = "subscription"
    else:
        max_projects = int(cfg.free_daily_projects_limit)
        max_minutes = float(cfg.free_daily_minutes_limit)
        max_exports = int(cfg.free_daily_exports_limit)
        tier_label = "free"

    if kind == "project":
        if used_projects >= max_projects:
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "DAILY_LIMIT_EXCEEDED",
                    "tier": tier,
                    "limitType": "projects",
                    "limit": max_projects,
                    "used": used_projects,
                    "error_message": (
                        f"Daily upload limit reached ({used_projects}/{max_projects} projects "
                        f"today on your {tier_label} plan). Resets at 00:00 UTC."
                    ),
                },
            )
        if additional_minutes > 0 and (used_minutes + additional_minutes) > max_minutes + 0.08:
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "DAILY_LIMIT_EXCEEDED",
                    "tier": tier,
                    "limitType": "minutes",
                    "limit": max_minutes,
                    "used": round(used_minutes, 2),
                    "error_message": (
                        f"Daily caption limit reached ({used_minutes:.1f}/{max_minutes:.1f} min "
                        f"today on your {tier_label} plan). Resets at 00:00 UTC."
                    ),
                },
            )
    elif kind == "export":
        if used_exports >= max_exports:
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "DAILY_LIMIT_EXCEEDED",
                    "tier": tier,
                    "limitType": "exports",
                    "limit": max_exports,
                    "used": used_exports,
                    "error_message": (
                        f"Daily export limit reached ({used_exports}/{max_exports} exports "
                        f"today on your {tier_label} plan). Resets at 00:00 UTC."
                    ),
                },
            )


async def record_daily_usage(
    db: AsyncSession,
    user_id: str,
    *,
    projects: int = 0,
    minutes: float = 0.0,
    exports: int = 0,
) -> None:
    if not user_id:
        return
    try:
        usage = await db.get(UsageRecord, user_id)
        tier = classify_plan_tier(usage)
        day = _today_key()
        metric = await _get_or_create_daily_metric(db, user_id, tier, day)
        metric.projects_count = int(metric.projects_count or 0) + int(projects)
        metric.minutes_used = float(metric.minutes_used or 0.0) + float(minutes)
        metric.exports_count = int(metric.exports_count or 0) + int(exports)
        metric.plan_tier = tier
        metric.updated_at = datetime.now(timezone.utc)
        await db.commit()
    except Exception:
        await db.rollback()


def _dir_stats(root: Path) -> dict[str, Any]:
    count = 0
    total_bytes = 0
    if root.exists():
        for entry in root.rglob("*"):
            if entry.is_file():
                count += 1
                try:
                    total_bytes += entry.stat().st_size
                except OSError:
                    pass
    return {"files": count, "sizeMb": round(total_bytes / (1024 * 1024), 2)}


def _host_memory_mb() -> tuple[int, int]:
    """Return (used_mb, total_mb) without extra dependencies."""
    total_mb = int(get_container_memory_mb() or 0)
    used_mb = 0
    try:
        if os.path.exists("/proc/meminfo"):
            info: dict[str, int] = {}
            with open("/proc/meminfo", encoding="utf-8") as fh:
                for line in fh:
                    parts = line.split()
                    if len(parts) >= 2:
                        info[parts[0].rstrip(":")] = int(parts[1])
            mem_total_kb = info.get("MemTotal", 0)
            mem_avail_kb = info.get("MemAvailable", info.get("MemFree", 0))
            if mem_total_kb > 0:
                total_mb = mem_total_kb // 1024
                used_mb = max(0, (mem_total_kb - mem_avail_kb) // 1024)
                return used_mb, total_mb
        if os.name == "nt":
            class _MEMORYSTATUSEX(ctypes.Structure):
                _fields_ = [
                    ("dwLength", ctypes.c_ulong),
                    ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong),
                    ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong),
                    ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong),
                    ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
                ]

            stat = _MEMORYSTATUSEX()
            stat.dwLength = ctypes.sizeof(_MEMORYSTATUSEX)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat)):
                total_mb = int(stat.ullTotalPhys // (1024 * 1024))
                used_mb = int((stat.ullTotalPhys - stat.ullAvailPhys) // (1024 * 1024))
    except Exception:
        pass
    return used_mb, total_mb


def collect_system_health() -> dict[str, Any]:
    uptime_sec = int(max(0, time.monotonic() - SERVER_STARTED_MONOTONIC))
    used_ram_mb, total_ram_mb = _host_memory_mb()
    disk_target = UPLOADS_DIR if UPLOADS_DIR.exists() else BASE_DIR
    try:
        disk = shutil.disk_usage(disk_target)
        disk_total_gb = round(disk.total / (1024**3), 2)
        disk_used_gb = round(disk.used / (1024**3), 2)
        disk_free_gb = round(disk.free / (1024**3), 2)
        disk_percent = round((disk.used / disk.total) * 100, 1) if disk.total else 0.0
    except OSError:
        disk_total_gb = disk_used_gb = disk_free_gb = disk_percent = 0.0

    remotion_state = os.getenv("REMOTION_SETUP_STATE", "ready")
    ram_percent = round((used_ram_mb / total_ram_mb) * 100, 1) if total_ram_mb else 0.0
    status = "healthy"
    if disk_percent >= 92 or ram_percent >= 92:
        status = "degraded"

    return {
        "status": status,
        "uptimeSeconds": uptime_sec,
        "startedAt": SERVER_STARTED_AT.isoformat(),
        "pythonVersion": sys.version.split()[0],
        "platform": f"{platform.system()} {platform.release()}".strip(),
        "cpuCores": os.cpu_count() or 1,
        "memory": {
            "usedMb": used_ram_mb,
            "totalMb": total_ram_mb,
            "percent": ram_percent,
        },
        "disk": {
            "usedGb": disk_used_gb,
            "totalGb": disk_total_gb,
            "freeGb": disk_free_gb,
            "percent": disk_percent,
        },
        "storage": {
            "uploads": _dir_stats(UPLOADS_DIR),
            "exports": _dir_stats(EXPORTS_DIR),
            "temp": _dir_stats(TEMP_DIR),
        },
        "ffmpegAvailable": bool(shutil.which("ffmpeg")),
        "remotionState": remotion_state,
        "projectRetentionDays": int(settings.project_retention_days),
        "services": {
            "supabaseAuth": bool(settings.supabase_url.strip()),
            "razorpay": is_razorpay_configured(),
            "razorpayWebhook": bool(settings.razorpay_webhook_secret.strip()),
            "gemini": bool(settings.gemini_api_key.strip()),
            "groq": bool(settings.groq_api_key.strip()),
            "openai": bool(settings.openai_api_key.strip()),
            "adminConfigured": bool(get_admin_email_set()),
        },
    }


async def collect_database_health(db: AsyncSession) -> dict[str, Any]:
    t0 = time.perf_counter()
    connected = True
    error_msg: str | None = None
    try:
        await db.execute(text("SELECT 1"))
    except Exception as exc:
        connected = False
        error_msg = str(exc)
    ping_ms = round((time.perf_counter() - t0) * 1000, 2)

    dialect = "unknown"
    try:
        bind = db.get_bind()
        dialect = bind.dialect.name
    except Exception:
        pass

    db_size_mb: float | None = None
    if dialect == "sqlite":
        url = settings.database_url
        if "///" in url:
            raw_path = url.split("///", 1)[1].split("?", 1)[0]
            candidate = Path(raw_path)
            if not candidate.is_absolute():
                candidate = BASE_DIR / candidate
            if candidate.exists():
                try:
                    db_size_mb = round(candidate.stat().st_size / (1024 * 1024), 2)
                except OSError:
                    pass

    tables = [
        ("projects", ProjectRecord),
        ("usage", UsageRecord),
        ("billing_orders", BillingOrderRecord),
        ("billing_webhook_events", WebhookEventRecord),
        ("promo_redemptions", PromoRedemptionRecord),
        ("daily_usage_metrics", DailyUsageMetricRecord),
        ("system_settings", SystemSettingsRecord),
        ("rate_limit_rules", RateLimitRuleRecord),
    ]
    counts: dict[str, int] = {}
    if connected:
        for name, model in tables:
            try:
                counts[name] = int((await db.scalar(select(func.count()).select_from(model))) or 0)
            except Exception:
                counts[name] = 0

    expired_pending = 0
    if connected:
        try:
            now = datetime.now(timezone.utc)
            all_proj = (
                await db.execute(select(ProjectRecord.created_at, ProjectRecord.expires_at))
            ).all()
            ret_delta = timedelta(days=int(settings.project_retention_days))
            for created_at, expires_at in all_proj:
                exp = _as_utc(expires_at)
                if exp is None:
                    base = _as_utc(created_at) or now
                    exp = base + ret_delta
                if exp <= now:
                    expired_pending += 1
        except Exception:
            pass

    status = "healthy" if connected and ping_ms < 500 else ("degraded" if connected else "down")
    return {
        "status": status,
        "connected": connected,
        "dialect": dialect,
        "pingMs": ping_ms,
        "sizeMb": db_size_mb,
        "ephemeralWarning": dialect == "sqlite",
        "expiredProjectsPendingPurge": expired_pending,
        "tables": counts,
        "error": error_msg,
    }


def _iso_week_start(dt: datetime) -> datetime:
    d = dt.date()
    monday = d - timedelta(days=d.weekday())
    return datetime(monday.year, monday.month, monday.day, tzinfo=timezone.utc)


def _month_shift(year: int, month: int, delta: int) -> tuple[int, int]:
    idx = (year * 12 + (month - 1)) + delta
    return idx // 12, (idx % 12) + 1


async def compute_admin_overview(db: AsyncSession, days: int = 14) -> dict[str, Any]:
    days = max(7, min(90, int(days)))
    now = datetime.now(timezone.utc)
    today_date = now.date()
    today_str = today_date.strftime("%Y-%m-%d")
    start_date = today_date - timedelta(days=days - 1)
    week_ago_date = today_date - timedelta(days=6)
    month_ago_date = today_date - timedelta(days=29)

    usage_rows = (await db.scalars(select(UsageRecord))).all()
    project_meta = (
        await db.execute(
            select(
                ProjectRecord.user_id,
                ProjectRecord.created_at,
                ProjectRecord.duration,
            )
        )
    ).all()
    order_rows = (
        await db.scalars(
            select(BillingOrderRecord).order_by(BillingOrderRecord.created_at.desc())
        )
    ).all()
    metric_rows = (await db.scalars(select(DailyUsageMetricRecord))).all()

    usage_by_user = {u.id: u for u in usage_rows}
    all_user_ids: set[str] = set(usage_by_user.keys())
    for uid, _created, _dur in project_meta:
        if uid:
            all_user_ids.add(uid)
    for o in order_rows:
        if o.user_id:
            all_user_ids.add(o.user_id)

    free_users = 0
    subscription_users = 0
    one_time_paid_users = 0
    plan_breakdown: dict[str, int] = defaultdict(int)
    active_subscriptions = 0
    estimated_mrr_inr = 0.0

    for uid in all_user_ids:
        u = usage_by_user.get(uid)
        plan_id = (u.plan_id if u and u.plan_id else "free").strip().lower()
        plan_breakdown[plan_id] += 1
        tier = classify_plan_tier(u, now)
        if tier == "subscription":
            subscription_users += 1
            if plan_id in SUBSCRIPTION_PLAN_IDS:
                spec = PLAN_CATALOG.get(plan_id)
                if spec:
                    active_subscriptions += 1
                    cycle = (u.billing_cycle or "monthly").lower() if u else "monthly"
                    estimated_mrr_inr += (
                        spec.yearly_inr / 12.0 if cycle == "yearly" else float(spec.monthly_inr)
                    )
        else:
            free_users += 1
            if plan_id in ONE_TIME_PLAN_IDS:
                one_time_paid_users += 1

    # Build daily analytics series combining DailyUsageMetricRecord + historical ProjectRecord fallback
    date_keys = [(start_date + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days)]
    daily_map: dict[str, dict[str, Any]] = {
        dk: {
            "date": dk,
            "freeUsersSet": set(),
            "subUsersSet": set(),
            "freeProjects": 0,
            "subscriptionProjects": 0,
            "freeMinutes": 0.0,
            "subscriptionMinutes": 0.0,
            "freeExports": 0,
            "subscriptionExports": 0,
        }
        for dk in date_keys
    }

    active_today_users: set[str] = set()
    active_7d_users: set[str] = set()
    metric_covered_pairs: set[tuple[str, str]] = set()

    free_used_projects_today = 0
    free_used_minutes_today = 0.0
    free_used_exports_today = 0
    sub_used_projects_today = 0
    sub_used_minutes_today = 0.0
    sub_used_exports_today = 0

    for m in metric_rows:
        metric_covered_pairs.add((m.day, m.user_id))
        if m.day == today_str:
            active_today_users.add(m.user_id)
            if m.plan_tier == "subscription":
                sub_used_projects_today += int(m.projects_count or 0)
                sub_used_minutes_today += float(m.minutes_used or 0.0)
                sub_used_exports_today += int(m.exports_count or 0)
            else:
                free_used_projects_today += int(m.projects_count or 0)
                free_used_minutes_today += float(m.minutes_used or 0.0)
                free_used_exports_today += int(m.exports_count or 0)
        try:
            m_date = datetime.strptime(m.day, "%Y-%m-%d").date()
            if m_date >= week_ago_date:
                active_7d_users.add(m.user_id)
        except ValueError:
            pass

        bucket = daily_map.get(m.day)
        if bucket:
            if m.plan_tier == "subscription":
                bucket["subUsersSet"].add(m.user_id)
                bucket["subscriptionProjects"] += int(m.projects_count or 0)
                bucket["subscriptionMinutes"] += float(m.minutes_used or 0.0)
                bucket["subscriptionExports"] += int(m.exports_count or 0)
            else:
                bucket["freeUsersSet"].add(m.user_id)
                bucket["freeProjects"] += int(m.projects_count or 0)
                bucket["freeMinutes"] += float(m.minutes_used or 0.0)
                bucket["freeExports"] += int(m.exports_count or 0)

    # Backfill older projects created before daily_usage_metrics existed so charts show real history
    for uid, created_at, dur in project_meta:
        if not uid or not created_at:
            continue
        c_utc = _as_utc(created_at)
        if not c_utc:
            continue
        dk = c_utc.strftime("%Y-%m-%d")
        if (dk, uid) in metric_covered_pairs:
            continue
        if c_utc.date() == today_date:
            active_today_users.add(uid)
        if c_utc.date() >= week_ago_date:
            active_7d_users.add(uid)
        bucket = daily_map.get(dk)
        if not bucket:
            continue
        tier = classify_plan_tier(usage_by_user.get(uid), now)
        mins = max(0.0, float(dur or 0.0) / 60.0)
        if tier == "subscription":
            bucket["subUsersSet"].add(uid)
            bucket["subscriptionProjects"] += 1
            bucket["subscriptionMinutes"] += mins
        else:
            bucket["freeUsersSet"].add(uid)
            bucket["freeProjects"] += 1
            bucket["freeMinutes"] += mins

    daily_analytics = []
    for dk in date_keys:
        b = daily_map[dk]
        daily_analytics.append(
            {
                "date": dk,
                "freeUsers": len(b["freeUsersSet"]),
                "subscriptionUsers": len(b["subUsersSet"]),
                "freeProjects": b["freeProjects"],
                "subscriptionProjects": b["subscriptionProjects"],
                "freeMinutes": round(b["freeMinutes"], 2),
                "subscriptionMinutes": round(b["subscriptionMinutes"], 2),
                "freeExports": b["freeExports"],
                "subscriptionExports": b["subscriptionExports"],
                "totalProjects": b["freeProjects"] + b["subscriptionProjects"],
                "totalMinutes": round(b["freeMinutes"] + b["subscriptionMinutes"], 2),
            }
        )

    # Daily limits & how many users hit caps today
    cfg = await get_or_create_system_settings(db)
    free_at_cap = 0
    sub_at_cap = 0
    for m in metric_rows:
        if m.day != today_str:
            continue
        if m.plan_tier == "subscription":
            if (
                int(m.projects_count or 0) >= int(cfg.sub_daily_projects_limit)
                or float(m.minutes_used or 0.0) >= float(cfg.sub_daily_minutes_limit)
                or int(m.exports_count or 0) >= int(cfg.sub_daily_exports_limit)
            ):
                sub_at_cap += 1
        else:
            if (
                int(m.projects_count or 0) >= int(cfg.free_daily_projects_limit)
                or float(m.minutes_used or 0.0) >= float(cfg.free_daily_minutes_limit)
                or int(m.exports_count or 0) >= int(cfg.free_daily_exports_limit)
            ):
                free_at_cap += 1

    # Revenue analytics: daily (selected days), weekly (12w), monthly (12m)
    paid_orders = 0
    pending_orders = 0
    failed_orders = 0
    all_time_inr = 0.0
    today_inr = 0.0
    week_inr = 0.0
    month_inr = 0.0

    rev_daily: dict[str, dict[str, Any]] = {
        dk: {"date": dk, "label": dk[5:], "totalInr": 0.0, "subscriptionInr": 0.0, "oneTimeInr": 0.0, "orders": 0}
        for dk in date_keys
    }

    current_week_start = _iso_week_start(now)
    week_keys: list[str] = []
    rev_weekly: dict[str, dict[str, Any]] = {}
    for offset in range(11, -1, -1):
        ws = current_week_start - timedelta(weeks=offset)
        wk = ws.strftime("%Y-%m-%d")
        week_keys.append(wk)
        rev_weekly[wk] = {
            "weekStart": wk,
            "label": ws.strftime("%b %d"),
            "totalInr": 0.0,
            "subscriptionInr": 0.0,
            "oneTimeInr": 0.0,
            "orders": 0,
        }

    month_keys: list[str] = []
    rev_monthly: dict[str, dict[str, Any]] = {}
    for offset in range(11, -1, -1):
        y, mo = _month_shift(now.year, now.month, -offset)
        mk = f"{y:04d}-{mo:02d}"
        month_keys.append(mk)
        rev_monthly[mk] = {
            "month": mk,
            "label": datetime(y, mo, 1, tzinfo=timezone.utc).strftime("%b %y"),
            "totalInr": 0.0,
            "subscriptionInr": 0.0,
            "oneTimeInr": 0.0,
            "orders": 0,
        }

    by_plan_map: dict[str, dict[str, Any]] = defaultdict(lambda: {"orders": 0, "revenueInr": 0.0})

    for o in order_rows:
        st = (o.status or "").lower()
        amt_inr = float(o.amount_paise or 0) / 100.0
        if st in {"paid", "captured"}:
            paid_orders += 1
            all_time_inr += amt_inr
            by_plan_map[o.plan_id]["orders"] += 1
            by_plan_map[o.plan_id]["revenueInr"] += amt_inr
            c_utc = _as_utc(o.created_at)
            if c_utc:
                c_date = c_utc.date()
                is_sub = (o.purchase_mode or "").lower() == "subscription"
                if c_date == today_date:
                    today_inr += amt_inr
                if c_date >= week_ago_date:
                    week_inr += amt_inr
                if c_date >= month_ago_date:
                    month_inr += amt_inr

                dk = c_date.strftime("%Y-%m-%d")
                if dk in rev_daily:
                    rev_daily[dk]["totalInr"] += amt_inr
                    rev_daily[dk]["orders"] += 1
                    rev_daily[dk]["subscriptionInr" if is_sub else "oneTimeInr"] += amt_inr

                wk = _iso_week_start(c_utc).strftime("%Y-%m-%d")
                if wk in rev_weekly:
                    rev_weekly[wk]["totalInr"] += amt_inr
                    rev_weekly[wk]["orders"] += 1
                    rev_weekly[wk]["subscriptionInr" if is_sub else "oneTimeInr"] += amt_inr

                mk = f"{c_utc.year:04d}-{c_utc.month:02d}"
                if mk in rev_monthly:
                    rev_monthly[mk]["totalInr"] += amt_inr
                    rev_monthly[mk]["orders"] += 1
                    rev_monthly[mk]["subscriptionInr" if is_sub else "oneTimeInr"] += amt_inr
        elif st in {"failed", "cancelled", "expired"}:
            failed_orders += 1
        else:
            pending_orders += 1

    def _round_rev(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        for item in items:
            item["totalInr"] = round(item["totalInr"], 2)
            item["subscriptionInr"] = round(item["subscriptionInr"], 2)
            item["oneTimeInr"] = round(item["oneTimeInr"], 2)
        return items

    by_plan = sorted(
        [
            {
                "planId": pid,
                "planName": PLAN_CATALOG[pid].name if pid in PLAN_CATALOG else pid,
                "orders": vals["orders"],
                "revenueInr": round(vals["revenueInr"], 2),
            }
            for pid, vals in by_plan_map.items()
        ],
        key=lambda x: x["revenueInr"],
        reverse=True,
    )

    recent_orders = [
        {
            "id": o.id[:10],
            "planId": o.plan_id,
            "planName": PLAN_CATALOG[o.plan_id].name if o.plan_id in PLAN_CATALOG else o.plan_id,
            "purchaseMode": o.purchase_mode,
            "billingCycle": o.billing_cycle,
            "amountInr": round(float(o.amount_paise or 0) / 100.0, 2),
            "status": o.status,
            "createdAt": (_as_utc(o.created_at).isoformat() if o.created_at else None),
        }
        for o in order_rows[:10]
    ]

    rule_rows = await ensure_default_rate_limit_rules(db)
    rate_limiter.update_cache(rule_rows)
    rate_limit_rules = []
    for r in rule_rows:
        stats = rate_limiter.get_rule_stats(r.rule_key)
        rate_limit_rules.append(
            {
                "ruleKey": r.rule_key,
                "label": r.label,
                "description": r.description,
                "maxRequests": int(r.max_requests),
                "windowSeconds": int(r.window_seconds),
                "enabled": bool(r.enabled),
                "blockedCount": stats["blockedCount"],
                "activeClients": stats["activeClients"],
                "updatedAt": (_as_utc(r.updated_at).isoformat() if r.updated_at else None),
                "updatedBy": r.updated_by,
            }
        )

    system_health = collect_system_health()
    database_health = await collect_database_health(db)

    return {
        "generatedAt": now.isoformat(),
        "rangeDays": days,
        "users": {
            "total": len(all_user_ids),
            "free": free_users,
            "subscription": subscription_users,
            "oneTimePaid": one_time_paid_users,
            "activeToday": len(active_today_users),
            "activeLast7d": len(active_7d_users),
            "planBreakdown": dict(sorted(plan_breakdown.items(), key=lambda x: x[1], reverse=True)),
        },
        "dailyAnalytics": daily_analytics,
        "dailyLimits": {
            "freeDailyProjectsLimit": int(cfg.free_daily_projects_limit),
            "freeDailyMinutesLimit": float(cfg.free_daily_minutes_limit),
            "freeDailyExportsLimit": int(cfg.free_daily_exports_limit),
            "subDailyProjectsLimit": int(cfg.sub_daily_projects_limit),
            "subDailyMinutesLimit": float(cfg.sub_daily_minutes_limit),
            "subDailyExportsLimit": int(cfg.sub_daily_exports_limit),
            "enforceDailyLimits": bool(cfg.enforce_daily_limits),
            "updatedAt": (_as_utc(cfg.updated_at).isoformat() if cfg.updated_at else None),
            "updatedBy": cfg.updated_by,
            "todayUsage": {
                "freeProjects": free_used_projects_today,
                "freeMinutes": round(free_used_minutes_today, 2),
                "freeExports": free_used_exports_today,
                "freeUsersAtCap": free_at_cap,
                "subscriptionProjects": sub_used_projects_today,
                "subscriptionMinutes": round(sub_used_minutes_today, 2),
                "subscriptionExports": sub_used_exports_today,
                "subscriptionUsersAtCap": sub_at_cap,
            },
        },
        "rateLimitRules": rate_limit_rules,
        "revenue": {
            "currency": "INR",
            "summary": {
                "todayInr": round(today_inr, 2),
                "weekInr": round(week_inr, 2),
                "monthInr": round(month_inr, 2),
                "allTimeInr": round(all_time_inr, 2),
                "paidOrders": paid_orders,
                "pendingOrders": pending_orders,
                "failedOrders": failed_orders,
                "avgOrderValueInr": round(all_time_inr / paid_orders, 2) if paid_orders else 0.0,
                "estimatedMrrInr": round(estimated_mrr_inr, 2),
                "activeSubscriptions": active_subscriptions,
            },
            "daily": _round_rev([rev_daily[dk] for dk in date_keys]),
            "weekly": _round_rev([rev_weekly[wk] for wk in week_keys]),
            "monthly": _round_rev([rev_monthly[mk] for mk in month_keys]),
            "byPlan": by_plan,
            "recentOrders": recent_orders,
        },
        "systemHealth": system_health,
        "databaseHealth": database_health,
    }
