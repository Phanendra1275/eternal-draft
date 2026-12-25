from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, Integer, String, Text, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.config import settings


class Base(DeclarativeBase):
    pass


class ProjectRecord(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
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


class UsageRecord(Base):
    __tablename__ = "usage"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default="default_user")
    minutes_used: Mapped[float] = mapped_column(Float, default=0.0)
    minutes_limit: Mapped[float] = mapped_column(Float, default=settings.free_tier_minutes)


engine = create_async_engine(settings.database_url, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        existing = await session.scalar(select(UsageRecord).where(UsageRecord.id == "default_user"))
        if not existing:
            session.add(
                UsageRecord(
                    id="default_user",
                    minutes_used=0.0,
                    minutes_limit=settings.free_tier_minutes,
                )
            )
            await session.commit()


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
