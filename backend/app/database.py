from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, Integer, String, Text, inspect, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.config import settings


class Base(DeclarativeBase):
    pass


class ProjectRecord(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    # Supabase auth user id. NULL only on rows created before auth existed; those match no user.
    user_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(255), default="Untitled Project")
    media_type: Mapped[str] = mapped_column(String(16))
    media_filename: Mapped[str] = mapped_column(String(255))
    media_url: Mapped[str] = mapped_column(String(512))
    duration: Mapped[float] = mapped_column(Float, default=0.0)
    language: Mapped[str] = mapped_column(String(64), default="auto")
    script_mode: Mapped[str] = mapped_column(String(32), default="romanized")
    target_language: Mapped[str | None] = mapped_column(String(64), nullable=True)
    data_json: Mapped[str] = mapped_column(Text, default="{}")
    status: Mapped[str] = mapped_column(String(32), default="queued")
    step: Mapped[str] = mapped_column(String(128), default="Queued")
    progress: Mapped[int] = mapped_column(Integer, default=0)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, index=True
    )


class UsageRecord(Base):
    __tablename__ = "usage"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)  # Supabase auth user id
    minutes_used: Mapped[float] = mapped_column(Float, default=0.0)
    minutes_limit: Mapped[float] = mapped_column(Float, default=settings.free_tier_minutes)
    auto_trim_minutes_used: Mapped[float] = mapped_column(Float, default=0.0)
    auto_trim_minutes_limit: Mapped[float] = mapped_column(
        Float, default=settings.free_tier_autotrim_minutes
    )
    auto_trim_bonus_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    plan_id: Mapped[str] = mapped_column(String(32), default="free")
    billing_cycle: Mapped[str | None] = mapped_column(String(16), nullable=True)
    subscription_status: Mapped[str] = mapped_column(String(24), default="inactive")
    razorpay_subscription_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    current_period_end: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    feel_it_used: Mapped[bool] = mapped_column(Boolean, default=False)


class BillingOrderRecord(Base):
    __tablename__ = "billing_orders"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    plan_id: Mapped[str] = mapped_column(String(32))
    purchase_mode: Mapped[str] = mapped_column(String(16))  # once | subscription | addon
    billing_cycle: Mapped[str] = mapped_column(String(16))  # once | monthly | yearly
    amount_paise: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(8), default="INR")
    razorpay_order_id: Mapped[str | None] = mapped_column(String(64), nullable=True, unique=True)
    razorpay_subscription_id: Mapped[str | None] = mapped_column(
        String(64), nullable=True, index=True
    )
    razorpay_payment_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="created")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class WebhookEventRecord(Base):
    __tablename__ = "billing_webhook_events"

    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    event_type: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class PromoRedemptionRecord(Base):
    __tablename__ = "promo_redemptions"

    id: Mapped[str] = mapped_column(String(128), primary_key=True)  # f"{user_id}:{code}"
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    code: Mapped[str] = mapped_column(String(32), index=True)
    bonus_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    redeemed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class SystemSettingsRecord(Base):
    __tablename__ = "system_settings"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default="default")
    free_daily_projects_limit: Mapped[int] = mapped_column(Integer, default=5)
    free_daily_minutes_limit: Mapped[float] = mapped_column(Float, default=2.0)
    free_daily_exports_limit: Mapped[int] = mapped_column(Integer, default=5)
    sub_daily_projects_limit: Mapped[int] = mapped_column(Integer, default=50)
    sub_daily_minutes_limit: Mapped[float] = mapped_column(Float, default=120.0)
    sub_daily_exports_limit: Mapped[int] = mapped_column(Integer, default=50)
    enforce_daily_limits: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class DailyUsageMetricRecord(Base):
    __tablename__ = "daily_usage_metrics"

    id: Mapped[str] = mapped_column(String(96), primary_key=True)  # f"{day}:{user_id}"
    day: Mapped[str] = mapped_column(String(16), index=True)  # YYYY-MM-DD (UTC)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    plan_tier: Mapped[str] = mapped_column(String(24), default="free", index=True)  # free | subscription
    projects_count: Mapped[int] = mapped_column(Integer, default=0)
    minutes_used: Mapped[float] = mapped_column(Float, default=0.0)
    exports_count: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class RateLimitRuleRecord(Base):
    __tablename__ = "rate_limit_rules"

    rule_key: Mapped[str] = mapped_column(String(64), primary_key=True)
    label: Mapped[str] = mapped_column(String(128))
    description: Mapped[str] = mapped_column(String(255), default="")
    max_requests: Mapped[int] = mapped_column(Integer, default=60)
    window_seconds: Mapped[int] = mapped_column(Integer, default=60)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


engine = create_async_engine(settings.database_url, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


def _add_project_owner_column(conn) -> None:
    """create_all() never alters existing tables, so upgrade pre-auth databases here."""
    if "user_id" in {col["name"] for col in inspect(conn).get_columns("projects")}:
        return
    conn.execute(text("ALTER TABLE projects ADD COLUMN user_id VARCHAR(64)"))
    conn.execute(text("CREATE INDEX ix_projects_user_id ON projects (user_id)"))


def _ensure_usage_billing_columns(conn) -> None:
    """Upgrade existing usage tables with subscription and Auto-Trim columns safely."""
    existing = {col["name"] for col in inspect(conn).get_columns("usage")}
    migrations = [
        ("auto_trim_minutes_used", "FLOAT DEFAULT 0.0"),
        (
            "auto_trim_minutes_limit",
            f"FLOAT DEFAULT {float(settings.free_tier_autotrim_minutes)}",
        ),
        ("auto_trim_bonus_minutes", "FLOAT DEFAULT 0.0"),
        ("plan_id", "VARCHAR(32) DEFAULT 'free'"),
        ("billing_cycle", "VARCHAR(16)"),
        ("subscription_status", "VARCHAR(24) DEFAULT 'inactive'"),
        ("razorpay_subscription_id", "VARCHAR(64)"),
        ("current_period_end", "DATETIME"),
        ("feel_it_used", "BOOLEAN DEFAULT 0"),
    ]
    for name, ddl in migrations:
        if name not in existing:
            conn.execute(text(f"ALTER TABLE usage ADD COLUMN {name} {ddl}"))


def _ensure_billing_order_columns(conn) -> None:
    """Ensure Razorpay columns exist if an earlier billing_orders table is present."""
    existing = {col["name"] for col in inspect(conn).get_columns("billing_orders")}
    migrations = [
        ("razorpay_order_id", "VARCHAR(64)"),
        ("razorpay_subscription_id", "VARCHAR(64)"),
        ("razorpay_payment_id", "VARCHAR(64)"),
    ]
    for name, ddl in migrations:
        if name not in existing:
            conn.execute(text(f"ALTER TABLE billing_orders ADD COLUMN {name} {ddl}"))


def _ensure_project_expires_column(conn) -> None:
    """Ensure expires_at column exists on existing projects tables without dropping data."""
    if "expires_at" in {col["name"] for col in inspect(conn).get_columns("projects")}:
        return
    col_type = "TIMESTAMPTZ" if conn.dialect.name == "postgresql" else "DATETIME"
    conn.execute(text(f"ALTER TABLE projects ADD COLUMN expires_at {col_type}"))
    conn.execute(text("CREATE INDEX IF NOT EXISTS ix_projects_expires_at ON projects (expires_at)"))


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(_add_project_owner_column)
        await conn.run_sync(_ensure_project_expires_column)
        await conn.run_sync(_ensure_usage_billing_columns)
        await conn.run_sync(_ensure_billing_order_columns)


async def ensure_usage_record(session: AsyncSession, user_id: str) -> UsageRecord:
    rec = await session.get(UsageRecord, user_id)
    if rec:
        return rec
    rec = UsageRecord(
        id=user_id,
        minutes_used=0.0,
        minutes_limit=settings.free_tier_minutes,
        auto_trim_minutes_used=0.0,
        auto_trim_minutes_limit=settings.free_tier_autotrim_minutes,
    )
    session.add(rec)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
    rec = await session.get(UsageRecord, user_id)
    assert rec is not None
    return rec


async def add_usage_minutes(user_id: str, minutes: float) -> None:
    async with AsyncSessionLocal() as session:
        await ensure_usage_record(session, user_id)
        await session.execute(
            update(UsageRecord)
            .where(UsageRecord.id == user_id)
            .values(minutes_used=UsageRecord.minutes_used + minutes)
        )
        await session.commit()


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
