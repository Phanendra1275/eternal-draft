import asyncio
import json
import os
import shutil
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal, Optional

from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import AuthUser, get_current_user
from app.config import EXPORTS_DIR, TEMP_DIR, UPLOADS_DIR, settings
from app.database import ProjectRecord, UsageRecord, get_db, init_db
from app.schemas import (
    ExportResponse,
    ExportStartResponse,
    ExportStatusResponse,
    ExportVideoRequest,
    JobStatusResponse,
    ProjectData,
    ProjectUpdatePayload,
    StyleConfig,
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


async def _periodic_cleanup_loop() -> None:
    max_age = max(300.0, float(settings.file_retention_hours) * 3600.0)
    # Run initial cleanup only in containerized/tmp mode to avoid deleting local dev demos
    if os.name == "posix" or os.getenv("STORAGE_DIR"):
        await _cleanup_old_files(max_age)
    while True:
        await asyncio.sleep(1800)
        if os.name == "posix" or os.getenv("STORAGE_DIR"):
            await _cleanup_old_files(max_age)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    for directory in (UPLOADS_DIR, EXPORTS_DIR, TEMP_DIR):
        directory.mkdir(parents=True, exist_ok=True)
    await init_db()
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


@app.get("/api/usage")
async def get_usage(
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    usage = await db.get(UsageRecord, user.id)
    if not usage:
        return {"minutesUsed": 0.0, "minutesLimit": settings.free_tier_minutes}
    return {
        "minutesUsed": round(usage.minutes_used, 2),
        "minutesLimit": usage.minutes_limit,
    }


@app.get("/api/projects")
async def list_projects(
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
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
        thumb_file = UPLOADS_DIR / "thumbs" / f"{r.id}.jpg"
        aspect = "1:1" if r.media_type == "audio" else "9:16"
        if r.data_json:
            try:
                parsed = json.loads(r.data_json)
                aspect = parsed.get("styleConfig", {}).get("aspectRatio") or aspect
            except Exception:
                pass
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
                "createdAt": r.created_at.isoformat() if r.created_at else None,
                "updatedAt": r.updated_at.isoformat() if r.updated_at else None,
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

    project_id = str(uuid.uuid4())
    safe_filename = f"{project_id}{ext}"
    dest_path = UPLOADS_DIR / safe_filename

    with dest_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    project_title = title or Path(file.filename or "Untitled").stem
    record = ProjectRecord(
        id=project_id,
        user_id=user.id,
        title=project_title,
        media_type=media_type,
        media_filename=safe_filename,
        media_url=f"/uploads/{safe_filename}",
        language=language,
        script_mode=scriptMode,
        target_language=targetLanguage,
        status="queued",
        step="Queued",
        progress=5,
    )
    db.add(record)
    await db.commit()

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
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = await _require_project(db, project_id, user)
    if rec.status != "ready":
        raise HTTPException(status_code=409, detail=f"Project is {rec.status} ({rec.step})")
    rec.updated_at = datetime.now(timezone.utc)
    await db.commit()
    return ProjectData.model_validate_json(rec.data_json)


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

    # Remove uploaded media file (guarded inside UPLOADS_DIR)
    if media_filename:
        try:
            uploads_root = UPLOADS_DIR.resolve()
            media_path = (UPLOADS_DIR / media_filename).resolve()
            if media_path.parent == uploads_root and media_path.is_file():
                media_path.unlink(missing_ok=True)
        except OSError:
            pass

    # Remove generated cover thumbnail
    try:
        thumb_path = UPLOADS_DIR / "thumbs" / f"{project_id}.jpg"
        thumb_path.unlink(missing_ok=True)
    except OSError:
        pass

    # Remove any exported files tied to this project
    prefix = project_id[:8]
    if prefix and EXPORTS_DIR.exists():
        for pattern in (f"eternaldraft-{prefix}-*.mp4", f"eternalcut-{prefix}-*.mp4"):
            for export_file in EXPORTS_DIR.glob(pattern):
                try:
                    export_file.unlink(missing_ok=True)
                except OSError:
                    pass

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

    rec.data_json = data.model_dump_json()
    await db.commit()
    return data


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
    rec.script_mode = effective_script
    rec.target_language = targetLanguage
    rec.data_json = data.model_dump_json()
    await db.commit()
    return data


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
