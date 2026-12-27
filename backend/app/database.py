from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, Integer, String, Text, inspect, text, update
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


class UsageRecord(Base):
    __tablename__ = "usage"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)  # Supabase auth user id
    minutes_used: Mapped[float] = mapped_column(Float, default=0.0)
    minutes_limit: Mapped[float] = mapped_column(Float, default=settings.free_tier_minutes)


engine = create_async_engine(settings.database_url, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


def _add_project_owner_column(conn) -> None:
    """create_all() never alters existing tables, so upgrade pre-auth databases here."""
    if "user_id" in {col["name"] for col in inspect(conn).get_columns("projects")}:
        return
    conn.execute(text("ALTER TABLE projects ADD COLUMN user_id VARCHAR(64)"))
    conn.execute(text("CREATE INDEX ix_projects_user_id ON projects (user_id)"))


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(_add_project_owner_column)


async def add_usage_minutes(user_id: str, minutes: float) -> None:
    async with AsyncSessionLocal() as session:
        if not await session.get(UsageRecord, user_id):
            session.add(UsageRecord(id=user_id, minutes_used=0.0))
            try:
                await session.commit()
            except IntegrityError:
                await session.rollback()  # another job created the row first
        await session.execute(
            update(UsageRecord)
            .where(UsageRecord.id == user_id)
            .values(minutes_used=UsageRecord.minutes_used + minutes)
        )
        await session.commit()


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
