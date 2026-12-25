import json
from pathlib import Path
from sqlalchemy import select

from app.config import TEMP_DIR, UPLOADS_DIR
from app.database import AsyncSessionLocal, ProjectRecord, UsageRecord
from app.schemas import ProjectData, StyleConfig
from app.services.ai import (
    detect_auto_trim_cuts,
    transcribe_audio,
    transliterate_or_translate_words,
)
from app.services.media import (
    detect_silences,
    extract_audio,
    extract_cover_thumbnail,
    probe_media,
)


async def _update_job(
    project_id: str,
    *,
    status: str | None = None,
    step: str | None = None,
    progress: int | None = None,
    error: str | None = None,
    data: ProjectData | None = None,
    duration: float | None = None,
    language: str | None = None,
) -> None:
    async with AsyncSessionLocal() as session:
        rec = await session.scalar(select(ProjectRecord).where(ProjectRecord.id == project_id))
        if not rec:
            return
        if status is not None:
            rec.status = status
        if step is not None:
            rec.step = step
        if progress is not None:
            rec.progress = progress
        if error is not None:
            rec.error = error
        if duration is not None:
            rec.duration = duration
        if language is not None:
            rec.language = language
        if data is not None:
            rec.data_json = data.model_dump_json()
        await session.commit()


async def process_project_pipeline(project_id: str) -> None:
    async with AsyncSessionLocal() as session:
        rec = await session.scalar(select(ProjectRecord).where(ProjectRecord.id == project_id))
        if not rec:
            return
        media_path = UPLOADS_DIR / rec.media_filename
        media_type = rec.media_type
        media_url = rec.media_url
        title = rec.title
        language = rec.language
        script_mode = rec.script_mode
        target_language = rec.target_language

    wav_path = TEMP_DIR / f"{project_id}.wav"
    try:
        await _update_job(project_id, status="processing", step="Extracting Audio", progress=15)
        probe = await probe_media(media_path)
        duration = probe["duration"]
        await extract_audio(media_path, wav_path)
        if media_type == "video":
            thumb_path = UPLOADS_DIR / "thumbs" / f"{project_id}.jpg"
            await extract_cover_thumbnail(
                media_path, thumb_path, seek_sec=min(1.5, max(0.2, duration * 0.1))
            )

        await _update_job(
            project_id,
            status="processing",
            step="Transcribing Words",
            progress=40,
            duration=duration,
        )
        silences = await detect_silences(wav_path, duration)
        detected_lang, words = await transcribe_audio(
            wav_path, duration, language, silences=silences
        )

        await _update_job(
            project_id,
            status="processing",
            step="Transliterating / Translating",
            progress=65,
            language=detected_lang,
        )
        words = await transliterate_or_translate_words(
            words, detected_lang, script_mode, target_language
        )

        await _update_job(
            project_id,
            status="processing",
            step="Analyzing Auto-Trim",
            progress=85,
        )
        words = await detect_auto_trim_cuts(words)

        default_aspect = "1:1" if media_type == "audio" else "9:16"
        project_data = ProjectData(
            projectId=project_id,
            title=title,
            mediaType=media_type,  # type: ignore[arg-type]
            mediaUrl=media_url,
            duration=duration,
            language=detected_lang,
            scriptMode=script_mode,  # type: ignore[arg-type]
            targetLanguage=target_language,
            words=words,
            silences=silences,
            styleConfig=StyleConfig(aspectRatio=default_aspect),  # type: ignore[arg-type]
        )

        await _update_job(
            project_id,
            status="ready",
            step="Ready",
            progress=100,
            data=project_data,
        )

        # Update free-tier usage minutes
        async with AsyncSessionLocal() as session:
            usage = await session.scalar(select(UsageRecord).where(UsageRecord.id == "default_user"))
            if usage:
                usage.minutes_used = round(usage.minutes_used + (duration / 60.0), 2)
                await session.commit()

    except Exception as exc:
        await _update_job(
            project_id,
            status="failed",
            step="Failed",
            progress=0,
            error=str(exc),
        )
    finally:
        if wav_path.exists():
            try:
                wav_path.unlink()
            except OSError:
                pass
