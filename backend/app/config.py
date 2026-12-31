import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent

# Use writable /tmp/eternaldraft storage in Linux/Docker containers (Hugging Face Spaces),
# while keeping local Windows development uploads intact unless STORAGE_DIR is set.
_storage_override = os.getenv("STORAGE_DIR")
if _storage_override:
    STORAGE_ROOT = Path(_storage_override)
elif os.name == "posix":
    STORAGE_ROOT = Path("/tmp/eternaldraft")
else:
    STORAGE_ROOT = BASE_DIR

UPLOADS_DIR = STORAGE_ROOT / "uploads"
EXPORTS_DIR = STORAGE_ROOT / "exports"
TEMP_DIR = STORAGE_ROOT / "temp"

for directory in (UPLOADS_DIR, EXPORTS_DIR, TEMP_DIR):
    directory.mkdir(parents=True, exist_ok=True)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(BASE_DIR / ".env"), extra="ignore")

    gemini_api_key: str = ""
    openai_api_key: str = ""
    groq_api_key: str = ""
    transcription_provider: str = "auto"  # auto | groq | openai | faster-whisper | demo
    database_url: str = f"sqlite+aiosqlite:///{(BASE_DIR / 'fluxocut.db').as_posix()}"
    allowed_origins: str = "*"
    cors_origins: str = ""
    supabase_url: str = ""
    supabase_publishable_key: str = ""
    admin_emails: str = ""  # Comma-separated emails allowed to access /api/admin/* (fail-closed if empty)
    free_tier_minutes: float = 2.0
    free_tier_autotrim_minutes: float = 2.0
    project_retention_days: int = 10
    file_retention_hours: float = 240.0  # 10 days to match project retention timer
    remotion_concurrency: int = 1

    # Razorpay billing (optional until test/live keys are configured)
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""
    razorpay_plan_editor_monthly: str = ""
    razorpay_plan_editor_yearly: str = ""
    razorpay_plan_pro_monthly: str = ""
    razorpay_plan_pro_yearly: str = ""
    razorpay_plan_max_monthly: str = ""
    razorpay_plan_max_yearly: str = ""


settings = Settings()
