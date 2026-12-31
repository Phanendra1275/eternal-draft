import asyncio
import json
import os
import re
import subprocess
from pathlib import Path
from typing import Any, Callable, Iterable, Optional

from app.schemas import SilenceItem, StyleConfig, WordItem


ASPECT_DIMENSIONS: dict[str, tuple[int, int]] = {
    "9:16": (1080, 1920),
    "4:5": (1080, 1350),
    "1:1": (1080, 1080),
    "16:9": (1920, 1080),
    "original": (1080, 1920),
}

RESOLUTION_SCALE: dict[str, float] = {
    "1080p": 1.0,
    "2k": 4.0 / 3.0,
    "4k": 2.0,
}

RESOLUTION_CRF: dict[str, int] = {
    "1080p": 16,
    "2k": 15,
    "4k": 14,
}

BT709_COLOR_FLAGS: list[str] = [
    "-colorspace", "bt709",
    "-color_primaries", "bt709",
    "-color_trc", "bt709",
    "-color_range", "tv",
]


def get_target_dimensions(
    aspect_ratio: str,
    resolution: str = "1080p",
    source_width: int = 0,
    source_height: int = 0,
) -> tuple[int, int]:
    scale = RESOLUTION_SCALE.get(resolution, 1.0)
    max_long = 3840 if resolution == "4k" else (2560 if resolution == "2k" else 1920)
    if aspect_ratio == "original" and source_width > 0 and source_height > 0:
        long_edge = max(source_width, source_height)
        fit_ratio = min(scale, max_long / float(long_edge))
        w = max(2, round((source_width * fit_ratio) / 2) * 2)
        h = max(2, round((source_height * fit_ratio) / 2) * 2)
        return w, h
    base_w, base_h = ASPECT_DIMENSIONS.get(aspect_ratio, (1080, 1920))
    w = max(2, round((base_w * scale) / 2) * 2)
    h = max(2, round((base_h * scale) / 2) * 2)
    return w, h


def _run_subprocess(
    cmd: list[str], cwd: Optional[Path] = None
) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        cmd,
        cwd=str(cwd) if cwd else None,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )


async def run_cmd(
    cmd: list[str], cwd: Optional[Path] = None
) -> subprocess.CompletedProcess[str]:
    return await asyncio.to_thread(_run_subprocess, cmd, cwd)


async def run_cmd_with_progress(
    cmd: list[str],
    on_stdout_line: Optional[Callable[[str], None]] = None,
    cancel_event: Optional[asyncio.Event] = None,
    timeout_seconds: Optional[float] = None,
) -> subprocess.CompletedProcess[str]:
    """Run subprocess via Popen in a thread (Windows SelectorEventLoop safe) with live stdout, timeout & cancel."""
    loop = asyncio.get_running_loop()
    creationflags = subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0

    def _worker() -> subprocess.CompletedProcess[str]:
        import threading
        import time as _time

        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
            creationflags=creationflags,
        )
        stdout_lines: list[str] = []
        stderr_chunks: list[str] = []
        timed_out = False
        deadline = (_time.monotonic() + timeout_seconds) if timeout_seconds else None

        def _drain_stderr() -> None:
            assert proc.stderr is not None
            stderr_chunks.append(proc.stderr.read())

        t_err = threading.Thread(target=_drain_stderr, daemon=True)
        t_err.start()

        def _watchdog() -> None:
            nonlocal timed_out
            if deadline is None:
                return
            while proc.poll() is None:
                if cancel_event and cancel_event.is_set():
                    return
                if _time.monotonic() >= deadline:
                    timed_out = True
                    try:
                        proc.terminate()
                        proc.wait(timeout=3)
                    except Exception:
                        try:
                            proc.kill()
                        except Exception:
                            pass
                    return
                _time.sleep(0.5)

        t_wd = threading.Thread(target=_watchdog, daemon=True)
        t_wd.start()

        assert proc.stdout is not None
        for line in proc.stdout:
            if cancel_event and cancel_event.is_set():
                proc.terminate()
                break
            stdout_lines.append(line)
            if on_stdout_line:
                loop.call_soon_threadsafe(on_stdout_line, line)

        if cancel_event and cancel_event.is_set():
            try:
                proc.terminate()
                proc.wait(timeout=2)
            except Exception:
                proc.kill()
        else:
            proc.wait()

        t_err.join(timeout=2)
        if timed_out:
            return subprocess.CompletedProcess(
                args=cmd,
                returncode=124,
                stdout="".join(stdout_lines),
                stderr=f"Process timed out after {timeout_seconds}s\n" + "".join(stderr_chunks),
            )
        return subprocess.CompletedProcess(
            args=cmd,
            returncode=proc.returncode or 0,
            stdout="".join(stdout_lines),
            stderr="".join(stderr_chunks),
        )

    res = await asyncio.to_thread(_worker)
    if cancel_event and cancel_event.is_set():
        raise asyncio.CancelledError("Export cancelled by user")
    return res


async def probe_media(file_path: Path) -> dict:
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(file_path),
    ]
    proc = await run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {proc.stderr}")

    info = json.loads(proc.stdout or "{}")
    streams = info.get("streams", [])
    fmt = info.get("format", {})
    duration = float(fmt.get("duration") or 0.0)
    video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    fps = 30
    if video_stream:
        raw_rate = str(video_stream.get("avg_frame_rate") or video_stream.get("r_frame_rate") or "30/1")
        try:
            if "/" in raw_rate:
                num, den = raw_rate.split("/", 1)
                val = float(num) / float(den) if float(den) else 30.0
            else:
                val = float(raw_rate)
            # Preserve native standard frame rates (avoid 24/25/50fps pulldown judder!)
            if val >= 55.0:
                fps = 60
            elif val >= 45.0:
                fps = 50
            elif val >= 27.5:
                fps = 30
            elif val >= 24.5:
                fps = 25
            elif val >= 20.0:
                fps = 24
            else:
                fps = 30
        except (ValueError, ZeroDivisionError):
            fps = 30
    return {
        "duration": round(duration, 3),
        "has_video": video_stream is not None,
        "width": int(video_stream.get("width", 0)) if video_stream else 0,
        "height": int(video_stream.get("height", 0)) if video_stream else 0,
        "fps": fps,
    }


async def extract_audio(input_path: Path, output_wav: Path) -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(input_path),
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-c:a",
        "pcm_s16le",
        str(output_wav),
    ]
    proc = await run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"Audio extraction failed: {proc.stderr}")


async def extract_cover_thumbnail(
    video_path: Path, output_jpg: Path, seek_sec: float = 1.0
) -> bool:
    """Extract a crisp JPEG cover frame for the /projects card grid."""
    output_jpg.parent.mkdir(parents=True, exist_ok=True)
    for t in (seek_sec, 0.2, 0.0):
        cmd = [
            "ffmpeg",
            "-y",
            "-ss",
            f"{max(0.0, t):.2f}",
            "-i",
            str(video_path),
            "-frames:v",
            "1",
            "-vf",
            "scale='min(720,iw)':-2",
            "-q:v",
            "3",
            str(output_jpg),
        ]
        proc = await run_cmd(cmd)
        if proc.returncode == 0 and output_jpg.exists() and output_jpg.stat().st_size > 1000:
            return True
    return False


async def detect_silences(
    audio_path: Path,
    duration: float,
    min_duration: float = 0.45,
    noise_db: str = "-35dB",
) -> list[SilenceItem]:
    cmd = [
        "ffmpeg",
        "-i",
        str(audio_path),
        "-af",
        f"silencedetect=noise={noise_db}:d={min_duration}",
        "-f",
        "null",
        "-",
    ]
    proc = await run_cmd(cmd)
    stderr = proc.stderr or ""

    starts = [float(m.group(1)) for m in re.finditer(r"silence_start:\s*([0-9.]+)", stderr)]
    ends = [float(m.group(1)) for m in re.finditer(r"silence_end:\s*([0-9.]+)", stderr)]

    silences: list[SilenceItem] = []
    for idx, s_start in enumerate(starts):
        s_end = ends[idx] if idx < len(ends) else duration
        if s_end - s_start >= min_duration:
            silences.append(
                SilenceItem(
                    id=f"s_{idx + 1}",
                    start=round(s_start, 3),
                    end=round(min(s_end, duration), 3),
                    isCut=True,
                )
            )
    return silences


def merge_intervals(intervals: Iterable[tuple[float, float]]) -> list[tuple[float, float]]:
    sorted_iv = sorted((s, e) for s, e in intervals if e > s)
    if not sorted_iv:
        return []
    merged: list[tuple[float, float]] = [sorted_iv[0]]
    for start, end in sorted_iv[1:]:
        prev_s, prev_e = merged[-1]
        if start <= prev_e + 0.04:
            merged[-1] = (prev_s, max(prev_e, end))
        else:
            merged.append((start, end))
    return merged


def _subtract_intervals(
    base: tuple[float, float], protected: list[tuple[float, float]]
) -> list[tuple[float, float]]:
    """Subtract protected speech spans from a silence cut interval so spoken words never clip."""
    segs = [base]
    for ps, pe in protected:
        nxt: list[tuple[float, float]] = []
        for bs, be in segs:
            if pe <= bs or ps >= be:
                nxt.append((bs, be))
            else:
                if ps > bs:
                    nxt.append((bs, ps))
                if pe < be:
                    nxt.append((pe, be))
        segs = nxt
        if not segs:
            break
    return [(s, e) for s, e in segs if e - s >= 0.12]


def compute_keep_segments(
    duration: float,
    words: list[WordItem],
    silences: list[SilenceItem],
    apply_auto_trim: bool = True,
) -> list[tuple[float, float]]:
    if not apply_auto_trim:
        return [(0.0, duration)] if duration > 0 else []

    # Protect every non-cut spoken word (with small breath padding) so silence trimming
    # never deletes soft consonants or causes spoken words to vanish from captions/exports.
    protected_speech = merge_intervals(
        (max(0.0, w.start - 0.05), min(duration, w.end + 0.05))
        for w in words
        if not w.isCut and w.end > w.start
    )

    cut_ranges: list[tuple[float, float]] = []
    for w in words:
        if w.isCut and w.end > w.start:
            cut_ranges.append((max(0.0, w.start), min(duration, w.end)))
    for s in silences:
        if s.isCut and s.end > s.start:
            base = (max(0.0, s.start), min(duration, s.end))
            cut_ranges.extend(_subtract_intervals(base, protected_speech))

    merged_cuts = merge_intervals(cut_ranges)
    if not merged_cuts:
        return [(0.0, duration)] if duration > 0 else []

    keeps: list[tuple[float, float]] = []
    cursor = 0.0
    for c_start, c_end in merged_cuts:
        if c_start - cursor >= 0.05:
            keeps.append((round(cursor, 3), round(c_start, 3)))
        cursor = max(cursor, c_end)
    if duration - cursor >= 0.05:
        keeps.append((round(cursor, 3), round(duration, 3)))
    return keeps or [(0.0, duration)]


def map_time_to_trimmed(t: float, keep_segments: list[tuple[float, float]]) -> float | None:
    offset = 0.0
    for seg_start, seg_end in keep_segments:
        if t < seg_start:
            return round(offset, 3)
        if seg_start <= t <= seg_end:
            return round(offset + (t - seg_start), 3)
        offset += seg_end - seg_start
    return round(offset, 3)


def remap_words_for_export(
    words: list[WordItem],
    keep_segments: list[tuple[float, float]],
    apply_auto_trim: bool,
) -> list[WordItem]:
    if not apply_auto_trim:
        return [w for w in words if not w.isCut]

    remapped: list[WordItem] = []
    for w in words:
        if w.isCut:
            continue
        new_start = map_time_to_trimmed(w.start, keep_segments)
        new_end = map_time_to_trimmed(w.end, keep_segments)
        if new_start is None:
            continue
        if new_end is None or new_end <= new_start:
            new_end = new_start + max(0.09, min(0.35, w.end - w.start))
        remapped.append(
            w.model_copy(
                update={
                    "start": round(new_start, 3),
                    "end": round(max(new_start + 0.08, new_end), 3),
                }
            )
        )
    return remapped


def _format_ts_srt(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    hrs, rem = divmod(ms_total, 3600000)
    mins, rem = divmod(rem, 60000)
    secs, ms = divmod(rem, 1000)
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def _format_ts_vtt(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    hrs, rem = divmod(ms_total, 3600000)
    mins, rem = divmod(rem, 60000)
    secs, ms = divmod(rem, 1000)
    return f"{hrs:02d}:{mins:02d}:{secs:02d}.{ms:03d}"


def _format_ts_ass(seconds: float) -> str:
    cs_total = max(0, int(round(seconds * 100)))
    hrs, rem = divmod(cs_total, 360000)
    mins, rem = divmod(rem, 6000)
    secs, cs = divmod(rem, 100)
    return f"{hrs}:{mins:02d}:{secs:02d}.{cs:02d}"


def _apply_transform(text: str, transform: str) -> str:
    if transform == "uppercase":
        return text.upper()
    if transform == "lowercase":
        return text.lower()
    return text


def group_words_into_lines(words: list[WordItem], words_per_line: int) -> list[list[WordItem]]:
    n = max(1, min(5, words_per_line))
    lines: list[list[WordItem]] = []
    for i in range(0, len(words), n):
        chunk = words[i : i + n]
        if chunk:
            lines.append(chunk)
    return lines


def generate_srt(
    words: list[WordItem],
    silences: list[SilenceItem],
    duration: float,
    words_per_line: int = 3,
    text_transform: str = "none",
    apply_auto_trim: bool = True,
) -> str:
    keep_segments = compute_keep_segments(duration, words, silences, apply_auto_trim)
    active_words = remap_words_for_export(words, keep_segments, apply_auto_trim)
    lines = group_words_into_lines(active_words, words_per_line)

    out: list[str] = []
    for idx, line in enumerate(lines, start=1):
        start_ts = _format_ts_srt(line[0].start)
        end_ts = _format_ts_srt(line[-1].end)
        text = " ".join(_apply_transform(w.text, text_transform) for w in line)
        out.append(f"{idx}\n{start_ts} --> {end_ts}\n{text}\n")
    return "\n".join(out)


def generate_vtt(
    words: list[WordItem],
    silences: list[SilenceItem],
    duration: float,
    words_per_line: int = 3,
    text_transform: str = "none",
    apply_auto_trim: bool = True,
) -> str:
    keep_segments = compute_keep_segments(duration, words, silences, apply_auto_trim)
    active_words = remap_words_for_export(words, keep_segments, apply_auto_trim)
    lines = group_words_into_lines(active_words, words_per_line)

    out: list[str] = ["WEBVTT\n"]
    for idx, line in enumerate(lines, start=1):
        start_ts = _format_ts_vtt(line[0].start)
        end_ts = _format_ts_vtt(line[-1].end)
        text = " ".join(_apply_transform(w.text, text_transform) for w in line)
        out.append(f"{idx}\n{start_ts} --> {end_ts}\n{text}\n")
    return "\n".join(out)


def _hex_to_ass_color(hex_color: str, alpha_0_to_1: float = 1.0) -> str:
    cleaned = hex_color.strip().lstrip("#")
    if len(cleaned) != 6 or not re.fullmatch(r"[0-9a-fA-F]{6}", cleaned):
        cleaned = "FFFFFF"
    r, g, b = cleaned[0:2], cleaned[2:4], cleaned[4:6]
    alpha_byte = int(round((1.0 - max(0.0, min(1.0, alpha_0_to_1))) * 255))
    return f"&H{alpha_byte:02X}{b.upper()}{g.upper()}{r.upper()}"


def get_container_memory_mb() -> int:
    """Detect effective container/system RAM limit in MB (cgroup v2, cgroup v1, psutil, /proc/meminfo)."""
    env_override = os.getenv("CONTAINER_MEMORY_MB", "").strip()
    if env_override.isdigit():
        return int(env_override)

    limits: list[int] = []

    # cgroup v2 memory limit
    cg2 = Path("/sys/fs/cgroup/memory.max")
    if cg2.exists():
        try:
            raw = cg2.read_text(encoding="utf-8").strip()
            if raw.isdigit():
                val = int(raw) // (1024 * 1024)
                if 64 <= val < 1024 * 1024:
                    limits.append(val)
        except OSError:
            pass

    # cgroup v1 memory limit
    cg1 = Path("/sys/fs/cgroup/memory/memory.limit_in_bytes")
    if cg1.exists():
        try:
            raw = cg1.read_text(encoding="utf-8").strip()
            if raw.isdigit():
                val = int(raw) // (1024 * 1024)
                if 64 <= val < 1024 * 1024:
                    limits.append(val)
        except OSError:
            pass

    # Optional psutil
    try:
        import psutil  # type: ignore[import-untyped]

        limits.append(int(psutil.virtual_memory().total // (1024 * 1024)))
    except Exception:
        pass

    # Linux /proc/meminfo fallback
    meminfo = Path("/proc/meminfo")
    if meminfo.exists():
        try:
            match = re.search(r"MemTotal:\s+(\d+)\s+kB", meminfo.read_text(encoding="utf-8"))
            if match:
                limits.append(int(match.group(1)) // 1024)
        except OSError:
            pass

    return min(limits) if limits else 4096


_TELUGU_RE = re.compile(r"[\u0C00-\u0C7F]")


def _resolve_ass_font(font_family: str, has_telugu: bool) -> str:
    if has_telugu:
        # Prefer installed Linux/system Telugu font family so glyphs never render as boxes
        telugu_preferred = ("Noto Sans Telugu", "Noto Serif Telugu", "Anek Telugu", "Ramabhadra", "Tiro Telugu")
        if any(name.lower() in (font_family or "").lower() for name in telugu_preferred):
            return font_family
        return "Noto Sans Telugu"
    return font_family or "Noto Sans"


def _ass_escape(text: str) -> str:
    return (text or "").replace("\\", "/").replace("{", "(").replace("}", ")")


def _ass_fit_font_size(text: str, base_px: int, max_width: int, char_factor: float = 0.56) -> int:
    n = max(1, len(text or ""))
    return max(24, min(base_px, int(max_width / max(n * char_factor, 3.2))))


# Template-faithful fallback specs mirroring TXTFX_PRESETS so even low-RAM cloud
# containers (where headless Chromium cannot fit in 512MB) keep distinct template looks.
_ASS_TXTFX_SPECS: dict[str, dict[str, Any]] = {
    "txt1":  {"layout": "stack3", "main_font": "Inter",            "sec_font": "Inter",            "text": "#FFFFFF", "hero": "#00BDFF", "glow": "#00BDFF", "upper": True,  "italic_sec": False},
    "txt2":  {"layout": "stack3", "main_font": "Anton",            "sec_font": "Anton",            "text": "#FFFFFF", "hero": "#FF0000", "glow": "#FF0000", "upper": True,  "italic_sec": False},
    "txt3":  {"layout": "stack3", "main_font": "Anton",            "sec_font": "Lato",             "text": "#FFFFFF", "hero": "#FF0000", "glow": "#FF0000", "upper": True,  "italic_sec": True},
    "txt4":  {"layout": "stack3", "main_font": "Archivo Black",    "sec_font": "Anton",            "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#FFFFFF", "upper": True,  "italic_sec": False},
    "txt5":  {"layout": "script", "main_font": "Anton",            "sec_font": "Pinyon Script",    "text": "#FF0000", "hero": "#FFFFFF", "glow": "#FFFFFF", "upper": True,  "italic_sec": True},
    "txt6":  {"layout": "stack3", "main_font": "Anton",            "sec_font": "Archivo Black",    "text": "#FFFFFF", "hero": "#2E00FF", "glow": "#2E00FF", "upper": True,  "italic_sec": False},
    "txt7":  {"layout": "script", "main_font": "Anton",            "sec_font": "Pinyon Script",    "text": "#FF0000", "hero": "#FFFFFF", "glow": "#FF0000", "upper": True,  "italic_sec": True},
    "txt8":  {"layout": "script", "main_font": "Playfair Display", "sec_font": "Pinyon Script",    "text": "#FF0000", "hero": "#A200FF", "glow": "#A200FF", "upper": True,  "italic_sec": True},
    "txt9":  {"layout": "stack3", "main_font": "Anton",            "sec_font": "Anton",            "text": "#FFFFFF", "hero": "#387EFF", "glow": "#387EFF", "upper": True,  "italic_sec": False},
    "txt10": {"layout": "inline", "main_font": "Anton",            "sec_font": "Anton",            "text": "#FFFFFF", "hero": "#C000FF", "glow": "#C000FF", "upper": True,  "italic_sec": False},
    "txt11": {"layout": "stack3", "main_font": "Playfair Display", "sec_font": "Playfair Display", "text": "#FFFFFF", "hero": "#FF0006", "glow": "#FF0006", "upper": False, "italic_sec": True},
    "txt12": {"layout": "stack3", "main_font": "Anton",            "sec_font": "Anton",            "text": "#FFD200", "hero": "#FF0000", "glow": "#FFD200", "upper": True,  "italic_sec": False},
    "txt13": {"layout": "stack3", "main_font": "Anton",            "sec_font": "Anton",            "text": "#FFFFFF", "hero": "#01FF00", "glow": "#01FF00", "upper": True,  "italic_sec": False},
    "txt14": {"layout": "stack3", "main_font": "Archivo Black",    "sec_font": "Archivo Black",    "text": "#FFFFFF", "hero": "#00FF36", "glow": "#FFFFFF", "upper": True,  "italic_sec": False},
    "txt15": {"layout": "script", "main_font": "Playfair Display", "sec_font": "Pinyon Script",    "text": "#FFFFFF", "hero": "#FF0000", "glow": "#FF0000", "upper": True,  "italic_sec": True},
    "txt16": {"layout": "script", "main_font": "Anton",            "sec_font": "Pinyon Script",    "text": "#FFA000", "hero": "#FFFFFF", "glow": "#FFA000", "upper": True,  "italic_sec": True},
    "txt17": {"layout": "script", "main_font": "Anton",            "sec_font": "Pinyon Script",    "text": "#FFFFFF", "hero": "#0067FF", "glow": "#0067FF", "upper": False, "italic_sec": True},
    "txt18": {"layout": "stack3", "main_font": "Anton",            "sec_font": "Anton",            "text": "#EB9AFF", "hero": "#EA00FF", "glow": "#EA00FF", "upper": True,  "italic_sec": False},
    "txt19": {"layout": "stack3", "main_font": "Anton",            "sec_font": "Anton",            "text": "#FFFFFF", "hero": "#FF0000", "glow": "#FF0000", "upper": True,  "italic_sec": False},
    "txt20": {"layout": "script", "main_font": "Anton",            "sec_font": "Pinyon Script",    "text": "#FFFFFF", "hero": "#FF0000", "glow": "#FF0000", "upper": True,  "italic_sec": True},
    "txt21": {"layout": "stack3", "main_font": "Inter",            "sec_font": "Lato",             "text": "#FFFFFF", "hero": "#4A35FF", "glow": "#4A35FF", "upper": True,  "italic_sec": True},
    "txt22": {"layout": "stack3", "main_font": "Inter",            "sec_font": "Lato",             "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#FFFFFF", "upper": True,  "italic_sec": True},
    # All 20 Fluxo Signature templates (fc-*) — faithful colors, fonts & layouts on cloud FFmpeg .ass exports
    "fc-lyrical-pop":       {"layout": "stack3",     "main_font": "Inter",             "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#A855F7", "upper": False, "italic_sec": False},
    "fc-center-script":     {"layout": "script",     "main_font": "Inter",             "sec_font": "Caveat",        "text": "#FFFFFF", "hero": "#EF233C", "glow": "#EF233C", "upper": False, "italic_sec": False},
    "fc-script-lessons":    {"layout": "script",     "main_font": "Bebas Neue",        "sec_font": "Pinyon Script", "text": "#FFFFFF", "hero": "#EF233C", "glow": "#EF233C", "upper": True,  "italic_sec": False},
    "fc-hand-wiggle":       {"layout": "inline",     "main_font": "Caveat",            "sec_font": "Caveat",        "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#FFFFFF", "upper": False, "italic_sec": False},
    "fc-hand-underline":    {"layout": "inline",     "main_font": "Caveat",            "sec_font": "Caveat",        "text": "#FFFFFF", "hero": "#EF4444", "glow": "#EF4444", "upper": False, "italic_sec": False},
    "fc-red-signature":     {"layout": "script",     "main_font": "Anton",             "sec_font": "Pinyon Script", "text": "#DC2626", "hero": "#FFFFFF", "glow": "#DC2626", "upper": True,  "italic_sec": False},
    "fc-glow-caps":         {"layout": "stack2",     "main_font": "Montserrat",        "sec_font": "Montserrat",    "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#38BDF8", "upper": True,  "italic_sec": False},
    "fc-italic-glow":       {"layout": "inline",     "main_font": "Inter",             "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#4ADE80", "upper": False, "italic_sec": True},
    "fc-mint-pop":          {"layout": "stack3",     "main_font": "Anton",             "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#22C55E", "glow": "#22C55E", "upper": False, "italic_sec": False},
    "fc-paper-tags":        {"layout": "paper_tags", "main_font": "Plus Jakarta Sans", "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#A05A38", "glow": "#7C4426", "upper": False, "italic_sec": False},
    "fc-ekdam":             {"layout": "stack3",     "main_font": "Plus Jakarta Sans", "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#F97316", "glow": "#F97316", "upper": False, "italic_sec": True},
    "fc-kinetic-stack":     {"layout": "stack3",     "main_font": "Anton",             "sec_font": "Anton",         "text": "#FFFFFF", "hero": "#D9F936", "glow": "#D9F936", "upper": True,  "italic_sec": False},
    "fc-trio-lockup":       {"layout": "stack3",     "main_font": "Inter",             "sec_font": "Caveat",        "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#FFFFFF", "upper": False, "italic_sec": False},
    "fc-neon-script":       {"layout": "script",     "main_font": "Archivo Black",     "sec_font": "Pinyon Script", "text": "#39FF14", "hero": "#FFFFFF", "glow": "#39FF14", "upper": False, "italic_sec": False},
    "fc-zyada":             {"layout": "stack2",     "main_font": "Archivo Black",     "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#22C55E", "glow": "#22C55E", "upper": True,  "italic_sec": False},
    "fc-magazine":          {"layout": "stack3",     "main_font": "Montserrat",        "sec_font": "Pinyon Script", "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#FFFFFF", "upper": True,  "italic_sec": True},
    "fc-felt-forever":      {"layout": "script",     "main_font": "Inter",             "sec_font": "Pinyon Script", "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#FFFFFF", "upper": False, "italic_sec": False},
    "fc-editorial-justify": {"layout": "stack2",     "main_font": "Inter",             "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#FFFFFF", "glow": "#FFFFFF", "upper": True,  "italic_sec": False},
    "fc-back-green":        {"layout": "stack3",     "main_font": "Archivo Black",     "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#22C55E", "glow": "#22C55E", "upper": True,  "italic_sec": False},
    "fc-yellow-signature":  {"layout": "script",     "main_font": "Anton",             "sec_font": "Caveat",        "text": "#FDE047", "hero": "#EF233C", "glow": "#FDE047", "upper": True,  "italic_sec": False},
    # All 10 Promo Hook templates (pr-*)
    "pr-short-form":        {"layout": "stack2",     "main_font": "Archivo Black",     "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#FACC15", "glow": "#FACC15", "upper": True,  "italic_sec": True},
    "pr-viral-edit":        {"layout": "stack2",     "main_font": "Archivo Black",     "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#A855F7", "glow": "#8B5CF6", "upper": True,  "italic_sec": True},
    "pr-retention":         {"layout": "stack2",     "main_font": "Playfair Display",  "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#EF4444", "glow": "#EF4444", "upper": False, "italic_sec": False},
    "pr-attention":         {"layout": "stack2",     "main_font": "Archivo Black",     "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#4ADE80", "glow": "#4ADE80", "upper": True,  "italic_sec": True},
    "pr-glowing-text":      {"layout": "script",     "main_font": "Plus Jakarta Sans", "sec_font": "Pinyon Script", "text": "#FFFFFF", "hero": "#FDBA74", "glow": "#FB923C", "upper": False, "italic_sec": False},
    "pr-nonstop-feeling":   {"layout": "stack2",     "main_font": "Anton",             "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#6EE7B7", "glow": "#34D399", "upper": True,  "italic_sec": True},
    "pr-transitions":       {"layout": "stack2",     "main_font": "Archivo Black",     "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#A5B4FC", "glow": "#818CF8", "upper": True,  "italic_sec": True},
    "pr-success":           {"layout": "stack2",     "main_font": "Archivo Black",     "sec_font": "Inter",         "text": "#FFFFFF", "hero": "#FDE047", "glow": "#FACC15", "upper": True,  "italic_sec": False},
    "pr-infinite":          {"layout": "inline",     "main_font": "Plus Jakarta Sans", "sec_font": "Plus Jakarta Sans", "text": "#E879F9", "hero": "#60A5FA", "glow": "#A855F7", "upper": False, "italic_sec": False},
    "pr-preset-ice":        {"layout": "stack2",     "main_font": "Playfair Display",  "sec_font": "Plus Jakarta Sans", "text": "#FFFFFF", "hero": "#7DD3FC", "glow": "#38BDF8", "upper": False, "italic_sec": False},
}


def generate_ass(
    words: list[WordItem],
    style: StyleConfig,
    width: int,
    height: int,
) -> str:
    has_telugu = any(_TELUGU_RE.search(w.text or "") for w in words)
    tpl_id = (style.templateId or "").lower()
    spec = _ASS_TXTFX_SPECS.get(tpl_id)
    res_scale = width / 1080.0
    max_w = int(width * 0.84)

    def pick_font(preferred: str) -> str:
        return _resolve_ass_font(preferred, has_telugu)

    main_font = pick_font(spec["main_font"] if spec else (style.fontFamily or "Poppins"))
    sec_font = pick_font(spec["sec_font"] if spec else (style.fontFamily or "Poppins"))
    text_hex = spec["text"] if spec else style.textColor
    hero_hex = spec["hero"] if spec else style.highlightColor
    glow_hex = spec["glow"] if spec else style.highlightColor

    primary_ass = _hex_to_ass_color(text_hex, 1.0)
    highlight_ass = _hex_to_ass_color(hero_hex, 1.0)
    glow_ass = _hex_to_ass_color(glow_hex, 0.72)
    outline_ass = _hex_to_ass_color(style.strokeColor or "#000000", 1.0)
    shadow_ass = _hex_to_ass_color("#000000", 0.82)

    bg_alpha = style.bgOpacity if (style.bgColor != "transparent" and not spec) else 0.0
    back_ass = _hex_to_ass_color(style.bgColor if style.bgColor != "transparent" else "#000000", bg_alpha)
    border_style = 3 if bg_alpha > 0.05 else 1

    x_px = int(round(((50.0 + float(style.xPosition or 0.0)) / 100.0) * width))
    y_px = int(round((style.yPosition / 100.0) * height))
    base_hero_px = max(44, int(round((style.fontSize or 52) * res_scale * 2.15)))
    base_inline_px = max(34, int(round((style.fontSize or 48) * res_scale * 1.28)))
    outline_px = round(max(1.5, float(style.strokeWidth or 2.0) * res_scale), 1)
    glow_bord = round(max(4.0, min(14.0, (style.glowIntensity or 14) * 0.45 * res_scale)), 1)
    glow_blur = round(max(4.0, min(14.0, (style.glowIntensity or 14) * 0.55 * res_scale)), 1)
    shadow_px = max(2, int(round(4 * res_scale)))

    italic_sec_flag = -1 if (spec and spec.get("italic_sec") and not has_telugu) else 0

    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{main_font},{base_inline_px},{primary_ass},{highlight_ass},{outline_ass},{back_ass},-1,0,0,0,100,100,0,0,{border_style},{outline_px},{shadow_px},5,48,48,24,1
Style: Hero,{main_font},{base_hero_px},{highlight_ass},{primary_ass},{outline_ass},{shadow_ass},-1,0,0,0,100,100,0,0,1,{max(1.0, outline_px * 0.55):.1f},{shadow_px},5,36,36,24,1
Style: Sub,{sec_font},{max(30, int(base_hero_px * 0.58))},{primary_ass},{highlight_ass},{outline_ass},{shadow_ass},-1,{italic_sec_flag},0,0,100,100,0,0,1,{max(1.0, outline_px * 0.5):.1f},{shadow_px},5,36,36,24,1
Style: Script,{sec_font},{max(42, int(base_hero_px * 0.92))},{highlight_ass},{primary_ass},{outline_ass},{shadow_ass},0,{italic_sec_flag},0,0,100,100,0,0,1,{max(0.8, outline_px * 0.4):.1f},{shadow_px},5,36,36,24,1
Style: Glow,{main_font},{base_hero_px},{glow_ass},{glow_ass},{glow_ass},&HFF000000,-1,0,0,0,100,100,0,0,1,{glow_bord},0,5,36,36,24,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = group_words_into_lines(words, style.wordsPerLine)
    events: list[str] = []

    def add_glow_event(layer_y: int, start_ts: str, end_ts: str, font_name: str, fs: int, color_hex: str, text: str, italic: int = 0) -> None:
        g_col = _hex_to_ass_color(color_hex, 0.72)
        esc = _ass_escape(text)
        events.append(
            f"Dialogue: 0,{start_ts},{end_ts},Glow,,0,0,0,,{{\\an5\\pos({x_px},{layer_y})\\fn{font_name}\\fs{fs}\\i{italic}\\1a&HFF&\\3c{g_col}\\3a&H60&\\bord{glow_bord}\\blur{glow_blur}\\fad(60,90)}}{esc}"
        )

    def add_crisp_event(layer: int, start_ts: str, end_ts: str, style_name: str, pos_x: int, pos_y: int, font_name: str, fs: int, color_hex: str, text: str, italic: int = 0, pop: bool = False) -> None:
        col = _hex_to_ass_color(color_hex, 1.0)
        esc = _ass_escape(text)
        anim = "\\fscx88\\fscy88\\t(0,150,\\fscx100\\fscy100)" if pop else "\\fscx96\\fscy96\\t(0,120,\\fscx100\\fscy100)"
        events.append(
            f"Dialogue: {layer},{start_ts},{end_ts},{style_name},,0,0,0,,{{\\an5\\pos({pos_x},{pos_y})\\fn{font_name}\\fs{fs}\\i{italic}\\c{col}\\bord0\\shad{shadow_px}\\fad(50,80){anim}}}{esc}"
        )

    line_gap_mult = 1.28 if has_telugu else 0.94

    for group_idx, line in enumerate(lines):
        if not line:
            continue
        next_line = lines[group_idx + 1] if group_idx + 1 < len(lines) else None
        line_start_val = line[0].start
        line_end_val = line[-1].end
        window_end_val = (
            min(next_line[0].start, line_end_val + 0.28)
            if next_line
            else (line_end_val + 0.25)
        )
        window_end_val = max(line_start_val + 0.09, window_end_val)
        start_ts = _format_ts_ass(line_start_val)
        end_ts = _format_ts_ass(window_end_val)

        if tpl_id == "motion-orbit":
            beat = group_idx % 3
            ws = [_apply_transform(w.text, "uppercase") for w in line]
            colors = (
                ["#A3E635", "#FFFFFF", "#8B5CF6"] if beat == 0
                else (["#A3E635", "#FDE047", "#FDE047"] if beat == 1 else ["#FFFFFF", "#FFFFFF", "#D946EF"])
            )
            step_y = int(round(base_hero_px * (0.95 if has_telugu else 0.72)))
            top_y = y_px - int(((len(ws) - 1) * step_y) / 2)
            for idx, txt in enumerate(ws):
                c_hex = colors[min(idx, len(colors) - 1)]
                use_script = beat == 1 and idx >= 1
                f_name = sec_font if use_script else main_font
                fs = _ass_fit_font_size(txt, int(base_hero_px * (0.98 if idx == len(ws) - 1 else 0.66)), max_w, 0.50 if use_script else 0.58)
                yy = top_y + idx * step_y
                if beat == 2 and idx == len(ws) - 1:
                    pill_col = _hex_to_ass_color("#D946EF", 1.0)
                    events.append(
                        f"Dialogue: 2,{start_ts},{end_ts},Hero,,0,0,0,,{{\\an5\\pos({x_px},{yy})\\fn{main_font}\\fs{fs}\\c&H00FFFFFF&\\3c{pill_col}\\4c{pill_col}\\bord{int(14 * res_scale)}\\xbord{int(28 * res_scale)}\\ybord{int(10 * res_scale)}\\shad0\\fad(50,80)\\fscx90\\fscy90\\t(0,140,\\fscx100\\fscy100)}}{_ass_escape(txt)}"
                    )
                else:
                    add_glow_event(yy, start_ts, end_ts, f_name, fs, c_hex, txt, italic=1 if use_script and not has_telugu else 0)
                    add_crisp_event(2, start_ts, end_ts, "Hero", x_px, yy, f_name, fs, c_hex, txt, italic=1 if use_script and not has_telugu else 0, pop=(idx == len(ws) - 1))
            continue

        if spec and spec["layout"] == "script":
            # TXTFX hero + overlapping calligraphic script (txt5, txt7, txt8, txt15, txt16, txt17, txt20)
            if len(line) >= 3:
                main_txt = f"{line[0].text} {line[1].text}"
                sub_txt = line[2].text
            elif len(line) == 2:
                main_txt = line[0].text
                sub_txt = line[1].text
            else:
                main_txt = line[0].text
                sub_txt = ""
            if spec["upper"]:
                main_txt = main_txt.upper()
            main_fs = _ass_fit_font_size(main_txt, int(base_hero_px * 1.18), max_w, 0.50)
            main_y = y_px - (int(main_fs * 0.16) if sub_txt else 0)
            add_glow_event(main_y, start_ts, end_ts, main_font, main_fs, spec["text"], main_txt)
            add_crisp_event(1, start_ts, end_ts, "Hero", x_px, main_y, main_font, main_fs, spec["text"], main_txt, pop=True)
            if sub_txt:
                if not has_telugu and "script" in sec_font.lower():
                    sub_txt = sub_txt.lower()
                sub_fs = _ass_fit_font_size(sub_txt, int(base_hero_px * 0.98), max_w, 0.42 if not has_telugu else 0.55)
                sub_y = main_y + int(main_fs * (0.68 if has_telugu else 0.48))
                sub_italic = 0 if (not has_telugu and "script" in sec_font.lower()) else (1 if not has_telugu else 0)
                add_glow_event(sub_y, start_ts, end_ts, sec_font, sub_fs, spec["glow"], sub_txt, italic=sub_italic)
                add_crisp_event(2, start_ts, end_ts, "Script", x_px, sub_y, sec_font, sub_fs, spec["hero"], sub_txt, italic=sub_italic, pop=True)
            continue

        if spec and spec["layout"] == "stack2":
            top_txt = line[0].text if len(line) >= 2 else ""
            hero_txt = " ".join(w.text for w in (line[1:] if len(line) >= 2 else line))
            if spec["upper"]:
                hero_txt = hero_txt.upper()
            if top_txt:
                top_fs = _ass_fit_font_size(top_txt, int(base_hero_px * 0.58), max_w, 0.54)
                hero_fs = _ass_fit_font_size(hero_txt, int(base_hero_px * 1.15), max_w, 0.52)
                top_y = y_px - int((top_fs * 0.48 + hero_fs * 0.42) * line_gap_mult)
                hero_y = y_px + int(top_fs * 0.34)
                add_crisp_event(1, start_ts, end_ts, "Sub", x_px, top_y, sec_font, top_fs, spec["text"], top_txt, italic=italic_sec_flag and 1 or 0)
                add_glow_event(hero_y, start_ts, end_ts, main_font, hero_fs, spec["glow"], hero_txt)
                add_crisp_event(2, start_ts, end_ts, "Hero", x_px, hero_y, main_font, hero_fs, spec["hero"], hero_txt, pop=True)
            else:
                hero_fs = _ass_fit_font_size(hero_txt, int(base_hero_px * 1.15), max_w, 0.52)
                add_glow_event(y_px, start_ts, end_ts, main_font, hero_fs, spec["glow"], hero_txt)
                add_crisp_event(2, start_ts, end_ts, "Hero", x_px, y_px, main_font, hero_fs, spec["hero"], hero_txt, pop=True)
            continue

        if spec and spec["layout"] == "paper_tags":
            tag_bg = _hex_to_ass_color(spec["hero"], 1.0)
            full_txt = "  ".join(_ass_escape(w.text) for w in line)
            fs = _ass_fit_font_size(full_txt, int(base_inline_px * 1.12), max_w, 0.58)
            pad_x = int(16 * res_scale)
            pad_y = int(8 * res_scale)
            events.append(
                f"Dialogue: 2,{start_ts},{end_ts},Hero,,0,0,0,,{{\\an5\\pos({x_px},{y_px})\\fn{main_font}\\fs{fs}\\c&H00FFFFFF&\\3c{tag_bg}\\4c{tag_bg}\\bord{pad_y}\\xbord{pad_x}\\ybord{pad_y}\\shad{shadow_px}\\frz-2\\fad(50,80)\\fscx92\\fscy92\\t(0,130,\\fscx100\\fscy100)}}{full_txt}"
            )
            continue

        if spec and spec["layout"] == "stack3":
            # TXTFX 3-line framing stack: w0 / w2 secondary + huge glowing center hero w1
            w0 = line[0].text if len(line) >= 1 else ""
            w1 = line[1].text if len(line) >= 2 else ""
            w2 = line[2].text if len(line) >= 3 else ""
            if spec["upper"]:
                w0, w1, w2 = w0.upper(), w1.upper(), w2.upper()
            elif tpl_id == "txt11":
                w0, w1, w2 = w0.lower(), w1.upper(), w2.lower()

            if len(line) == 1:
                fs0 = _ass_fit_font_size(w0, base_hero_px, max_w, 0.54)
                add_glow_event(y_px, start_ts, end_ts, main_font, fs0, spec["glow"], w0)
                add_crisp_event(2, start_ts, end_ts, "Hero", x_px, y_px, main_font, fs0, spec["hero"], w0, pop=True)
            elif len(line) == 2:
                fs0 = _ass_fit_font_size(w0, int(base_hero_px * 0.62), max_w, 0.58)
                fs1 = _ass_fit_font_size(w1, int(base_hero_px * 1.12), max_w, 0.52)
                gap = int(fs1 * 0.58 * line_gap_mult)
                add_crisp_event(1, start_ts, end_ts, "Sub", x_px, y_px - gap, sec_font, fs0, spec["text"], w0, italic=italic_sec_flag and 1 or 0)
                add_glow_event(y_px + int(gap * 0.45), start_ts, end_ts, main_font, fs1, spec["glow"], w1)
                add_crisp_event(2, start_ts, end_ts, "Hero", x_px, y_px + int(gap * 0.45), main_font, fs1, spec["hero"], w1, pop=True)
            else:
                fs0 = _ass_fit_font_size(w0, int(base_hero_px * 0.58), max_w, 0.58)
                fs1 = _ass_fit_font_size(w1, int(base_hero_px * 1.18), max_w, 0.52)
                fs2 = _ass_fit_font_size(w2, int(base_hero_px * 0.58), max_w, 0.58)
                gap_top = int((fs0 * 0.48 + fs1 * 0.44) * line_gap_mult)
                gap_bot = int((fs1 * 0.44 + fs2 * 0.48) * line_gap_mult)
                add_crisp_event(1, start_ts, end_ts, "Sub", x_px, y_px - gap_top, sec_font, fs0, spec["text"], w0, italic=italic_sec_flag and 1 or 0)
                add_glow_event(y_px, start_ts, end_ts, main_font, fs1, spec["glow"], w1)
                add_crisp_event(2, start_ts, end_ts, "Hero", x_px, y_px, main_font, fs1, spec["hero"], w1, pop=True)
                add_crisp_event(1, start_ts, end_ts, "Sub", x_px, y_px + gap_bot, sec_font, fs2, spec["text"], w2, italic=italic_sec_flag and 1 or 0)
            continue

        # Inline word-highlighted mode (txt10, standard/fluxo/promo inline templates)
        # Hold each active word across intra-line pauses up to the next word's start (and never overlap next line).
        scale_pct = int(round(100 + 14 * max(0.0, style.intensity or 1.0)))
        for active_idx, active_word in enumerate(line):
            next_word = line[active_idx + 1] if active_idx + 1 < len(line) else None
            a_start = _format_ts_ass(active_word.start)
            a_end_val = next_word.start if next_word else window_end_val
            a_end = _format_ts_ass(max(active_word.start + 0.05, min(window_end_val, a_end_val)))
            parts: list[str] = []
            for idx, w in enumerate(line):
                txt = _ass_escape(_apply_transform(w.text, "uppercase" if (spec and spec["upper"]) else style.textTransform))
                if idx == active_idx:
                    parts.append(
                        f"{{\\c{highlight_ass}\\fscx{scale_pct}\\fscy{scale_pct}\\blur{min(3.5, glow_blur):.1f}}}{txt}{{\\r}}"
                    )
                else:
                    parts.append(txt)
            line_text = f"{{\\an5\\pos({x_px},{y_px})}}" + " ".join(parts)
            events.append(f"Dialogue: 1,{a_start},{a_end},Default,,0,0,0,,{line_text}")

    return header + "\n".join(events) + "\n"


async def export_burned_mp4(
    input_path: Path,
    media_type: str,
    duration: float,
    output_path: Path,
    temp_dir: Path,
    words: list[WordItem],
    silences: list[SilenceItem],
    style: StyleConfig,
    apply_auto_trim: bool = True,
    resolution: str = "1080p",
    enhance_colors: bool = True,
    low_ram_mode: bool = False,
) -> float:
    src_probe = await probe_media(input_path) if media_type == "video" else {"width": 0, "height": 0, "fps": 30}
    target_fps = int(src_probe.get("fps") or 30)
    width, height = get_target_dimensions(
        style.aspectRatio,
        resolution,
        int(src_probe.get("width") or 0),
        int(src_probe.get("height") or 0),
    )
    level = (
        "5.2"
        if (resolution == "4k" and target_fps >= 50)
        else ("5.1" if resolution in ("2k", "4k") else "4.2")
    )
    if low_ram_mode:
        # Preserve sharp CABAC/deblocking/B-frame quality & smooth CFR playback while keeping RAM low (512MB safe)
        enc_args = [
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "17",
            "-profile:v", "high", "-level:v", level,
            "-x264-params", "rc-lookahead=10:ref=1:me=hex",
            "-threads", "2", "-pix_fmt", "yuv420p",
            "-fps_mode", "cfr", "-r", str(target_fps),
        ]
    else:
        crf = RESOLUTION_CRF.get(resolution, 16)
        enc_args = [
            "-c:v", "libx264", "-preset", "medium", "-crf", str(crf),
            "-profile:v", "high", "-level:v", level,
            "-pix_fmt", "yuv420p",
            "-fps_mode", "cfr", "-r", str(target_fps),
        ]
    keep_segments = compute_keep_segments(duration, words, silences, apply_auto_trim)
    remapped_words = remap_words_for_export(words, keep_segments, apply_auto_trim)
    trimmed_duration = round(sum(e - s for s, e in keep_segments), 3)

    ass_path = temp_dir.resolve() / f"{output_path.stem}.ass"
    ass_path.parent.mkdir(parents=True, exist_ok=True)
    output_abs = output_path.resolve()
    input_abs = input_path.resolve()
    ass_content = generate_ass(remapped_words, style, width, height)
    ass_path.write_text(ass_content, encoding="utf-8")

    # Run FFmpeg with cwd=ass_path.parent and reference the bare filename so spaces,
    # Windows drive letters (D:\), and Linux paths NEVER break FFmpeg's ass= filtergraph parser.
    ass_filter_name = ass_path.name.replace("'", "\\'")

    if media_type == "audio":
        bg_hex = style.canvasBg.lstrip("#")
        if len(bg_hex) != 6:
            bg_hex = "09090B"
        if len(keep_segments) == 1 and keep_segments[0][0] == 0.0 and abs(keep_segments[0][1] - duration) < 0.05:
            audio_filter = "[0:a]acopy[aout]"
        else:
            a_parts = []
            a_labels = []
            for idx, (s, e) in enumerate(keep_segments):
                a_parts.append(f"[0:a]atrim=start={s}:end={e},asetpts=PTS-STARTPTS[a{idx}]")
                a_labels.append(f"[a{idx}]")
            audio_filter = ";".join(a_parts) + ";" + "".join(a_labels) + f"concat=n={len(keep_segments)}:v=0:a=1[aout]"

        filter_complex = (
            f"color=c=0x{bg_hex}:s={width}x{height}:r=30:d={max(0.5, trimmed_duration)},"
            f"ass='{ass_filter_name}'[vout];{audio_filter}"
        )
        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(input_abs),
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-map",
            "[aout]",
            *enc_args,
            *BT709_COLOR_FLAGS,
            "-c:a",
            "aac",
            "-b:a",
            "192k" if low_ram_mode else "256k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(output_abs),
        ]
    else:
        enhance_chain = (
            ",eq=contrast=1.04:saturation=1.08:brightness=0.01,unsharp=5:5:0.45:5:5:0.0"
            if (enhance_colors and not low_ram_mode)
            else ""
        )
        scale_pad = (
            f"fps={target_fps},"
            f"scale={width}:{height}:flags=lanczos:force_original_aspect_ratio=decrease,"
            f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=black,"
            f"setsar=1{enhance_chain}"
        )
        if len(keep_segments) == 1 and keep_segments[0][0] == 0.0 and abs(keep_segments[0][1] - duration) < 0.05:
            vf = f"{scale_pad},ass='{ass_filter_name}'"
            cmd = [
                "ffmpeg",
                "-y",
                "-i",
                str(input_abs),
                "-vf",
                vf,
                *enc_args,
                *BT709_COLOR_FLAGS,
                "-c:a",
                "aac",
                "-b:a",
                "192k" if low_ram_mode else "256k",
                "-movflags",
                "+faststart",
                str(output_abs),
            ]
        else:
            parts = []
            labels = []
            for idx, (s, e) in enumerate(keep_segments):
                parts.append(f"[0:v]trim=start={s}:end={e},setpts=PTS-STARTPTS,{scale_pad}[v{idx}]")
                parts.append(f"[0:a]atrim=start={s}:end={e},asetpts=PTS-STARTPTS[a{idx}]")
                labels.append(f"[v{idx}][a{idx}]")
            concat_str = "".join(labels) + f"concat=n={len(keep_segments)}:v=1:a=1[vcat][acat]"
            filter_complex = ";".join(parts) + ";" + concat_str + f";[vcat]ass='{ass_filter_name}'[vout]"
            cmd = [
                "ffmpeg",
                "-y",
                "-i",
                str(input_abs),
                "-filter_complex",
                filter_complex,
                "-map",
                "[vout]",
                "-map",
                "[acat]",
                *enc_args,
                *BT709_COLOR_FLAGS,
                "-c:a",
                "aac",
                "-b:a",
                "192k" if low_ram_mode else "256k",
                "-movflags",
                "+faststart",
                str(output_abs),
            ]

    try:
        proc = await run_cmd(cmd, cwd=ass_path.parent)
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg export failed: {proc.stderr[-1500:]}")
        return trimmed_duration
    finally:
        try:
            ass_path.unlink(missing_ok=True)
        except OSError:
            pass


async def enhance_and_scale_video(
    input_path: Path,
    temp_dir: Path,
    target_w: int,
    target_h: int,
    stem: str,
) -> Path:
    """Apply high-quality Lanczos scaling + studio color/sharpness polish with BT.709 tags."""
    enhanced_path = temp_dir / f"{stem}_enhanced.mp4"
    vf = (
        f"scale={target_w}:{target_h}:flags=lanczos:force_original_aspect_ratio=decrease:force_divisible_by=2,"
        f"eq=contrast=1.04:saturation=1.08:brightness=0.01,"
        f"unsharp=5:5:0.45:5:5:0.0"
    )
    cmd = [
        "ffmpeg", "-y", "-i", str(input_path),
        "-vf", vf,
        "-c:v", "libx264", "-preset", "fast", "-crf", "15", "-pix_fmt", "yuv420p",
        *BT709_COLOR_FLAGS,
        "-c:a", "aac", "-b:a", "256k",
        str(enhanced_path),
    ]
    proc = await run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg color enhance failed: {proc.stderr[-1500:]}")
    return enhanced_path


async def trim_media_only(
    input_path: Path,
    media_type: str,
    duration: float,
    temp_dir: Path,
    keep_segments: list[tuple[float, float]],
    stem: str,
) -> Path:
    if (
        len(keep_segments) == 1
        and keep_segments[0][0] == 0.0
        and abs(keep_segments[0][1] - duration) < 0.05
    ):
        return input_path

    ext = ".wav" if media_type == "audio" else ".mp4"
    trimmed_path = temp_dir / f"{stem}_trimmed{ext}"
    parts: list[str] = []
    labels: list[str] = []

    if media_type == "audio":
        for idx, (s, e) in enumerate(keep_segments):
            parts.append(f"[0:a]atrim=start={s}:end={e},asetpts=PTS-STARTPTS[a{idx}]")
            labels.append(f"[a{idx}]")
        filter_complex = ";".join(parts) + ";" + "".join(labels) + f"concat=n={len(keep_segments)}:v=0:a=1[aout]"
        cmd = [
            "ffmpeg", "-y", "-i", str(input_path),
            "-filter_complex", filter_complex,
            "-map", "[aout]",
            str(trimmed_path),
        ]
    else:
        for idx, (s, e) in enumerate(keep_segments):
            parts.append(f"[0:v]trim=start={s}:end={e},setpts=PTS-STARTPTS[v{idx}]")
            parts.append(f"[0:a]atrim=start={s}:end={e},asetpts=PTS-STARTPTS[a{idx}]")
            labels.append(f"[v{idx}][a{idx}]")
        filter_complex = ";".join(parts) + ";" + "".join(labels) + f"concat=n={len(keep_segments)}:v=1:a=1[vout][aout]"
        encoder = await detect_hw_h264_encoder()
        cmd = [
            "ffmpeg", "-y", "-threads", "0", "-i", str(input_path),
            "-filter_complex", filter_complex,
            "-map", "[vout]", "-map", "[aout]",
            *_encoder_args(encoder, 13, fast_preset=True),
            "-pix_fmt", "yuv420p", "-fps_mode", "cfr",
            "-c:a", "aac", "-b:a", "256k",
            str(trimmed_path),
        ]
        proc = await run_cmd(cmd)
        if proc.returncode != 0 and encoder != "libx264":
            cmd_sw = [
                "ffmpeg", "-y", "-threads", "0", "-i", str(input_path),
                "-filter_complex", filter_complex,
                "-map", "[vout]", "-map", "[aout]",
                *_encoder_args("libx264", 13, fast_preset=True),
                "-pix_fmt", "yuv420p", "-fps_mode", "cfr",
                "-c:a", "aac", "-b:a", "256k",
                str(trimmed_path),
            ]
            proc = await run_cmd(cmd_sw)
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg trim failed: {proc.stderr[-1500:]}")
        return trimmed_path

    proc = await run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg trim failed: {proc.stderr[-1500:]}")
    return trimmed_path


_DETECTED_HW_ENCODER: str | None = None


async def detect_hw_h264_encoder() -> str:
    """Auto-detect available hardware H.264 encoder, falling back to libx264."""
    global _DETECTED_HW_ENCODER
    if _DETECTED_HW_ENCODER is not None:
        return _DETECTED_HW_ENCODER

    proc = await run_cmd(["ffmpeg", "-hide_banner", "-encoders"])
    output = proc.stdout or ""
    for enc in ("h264_nvenc", "h264_qsv", "h264_amf", "h264_videotoolbox"):
        if enc in output:
            _DETECTED_HW_ENCODER = enc
            return enc

    _DETECTED_HW_ENCODER = "libx264"
    return _DETECTED_HW_ENCODER


def _encoder_args(encoder: str, crf: int, fast_preset: bool = False) -> list[str]:
    if encoder == "h264_nvenc":
        preset = "p1" if fast_preset else "p2"
        return ["-c:v", "h264_nvenc", "-preset", preset, "-rc", "vbr", "-cq", str(crf), "-b:v", "0"]
    if encoder == "h264_qsv":
        return ["-c:v", "h264_qsv", "-global_quality", str(crf)]
    if encoder == "h264_amf":
        return ["-c:v", "h264_amf", "-quality", "speed" if fast_preset else "quality", "-qp_i", str(crf), "-qp_p", str(crf)]
    if encoder == "h264_videotoolbox":
        return ["-c:v", "h264_videotoolbox", "-q:v", "65"]
    return ["-c:v", "libx264", "-preset", "veryfast" if fast_preset else "medium", "-profile:v", "high", "-crf", str(crf)]


async def composite_overlay_ffmpeg(
    source_media: Path,
    overlay_webm: Path,
    output_path: Path,
    media_type: str,
    duration: float,
    target_w: int,
    target_h: int,
    target_fps: int,
    style: StyleConfig,
    resolution: str,
    enhance_colors: bool,
    was_trimmed: bool,
    source_w: int = 0,
    source_h: int = 0,
) -> None:
    """Composite transparent VP9 alpha caption overlay directly over original/trimmed media."""
    crf = RESOLUTION_CRF.get(resolution.lower(), 16)
    bg_hex = style.canvasBg.lstrip("#")
    if len(bg_hex) != 6:
        bg_hex = "0b0b0d"

    if media_type == "audio":
        filter_complex = (
            f"color=c=0x{bg_hex}:s={target_w}x{target_h}:r={target_fps}:d={max(0.5, duration)}[bg];"
            f"[bg][1:v]overlay=0:0:shortest=1,format=yuv420p[vout]"
        )
        audio_args = ["-c:a", "aac", "-b:a", "256k"]
    else:
        mt = style.mediaTransform
        res_scale = target_w / 1080.0
        mt_scale = (mt.scale if mt else 100.0) / 100.0
        mt_w = (mt.width if mt else 100.0) / 100.0
        mt_h = (mt.height if mt else 100.0) / 100.0
        dx = round((mt.x if mt else 0.0) * res_scale, 2)
        dy = round((mt.y if mt else 0.0) * res_scale, 2)
        rotate_deg = mt.rotate if mt else 0.0
        opacity = (mt.opacity if mt else 100.0) / 100.0
        c_top = mt.cropTop if mt else 0.0
        c_right = mt.cropRight if mt else 0.0
        c_bottom = mt.cropBottom if mt else 0.0
        c_left = mt.cropLeft if mt else 0.0
        fit_mode = "increase" if (mt and mt.fitMode == "cover") else "decrease"

        has_crop = c_top > 0 or c_right > 0 or c_bottom > 0 or c_left > 0
        is_default_transform = (
            not has_crop
            and abs(mt_scale - 1.0) < 0.001
            and abs(mt_w - 1.0) < 0.001
            and abs(mt_h - 1.0) < 0.001
            and abs(dx) < 0.1
            and abs(dy) < 0.1
            and abs(rotate_deg) < 0.01
            and opacity >= 0.999
        )
        dims_match = source_w == target_w and source_h == target_h

        # Fast path: when source matches target resolution with default transform, lock CFR fps to eliminate VFR stutter!
        if is_default_transform and dims_match:
            if enhance_colors:
                filter_complex = (
                    f"[0:v]fps={target_fps},eq=contrast=1.05:saturation=1.10,unsharp=3:3:0.5:3:3:0.0[vid];"
                    "[vid][1:v]overlay=0:0:shortest=1,format=yuv420p[vout]"
                )
            else:
                filter_complex = f"[0:v]fps={target_fps}[vid];[vid][1:v]overlay=0:0:shortest=1,format=yuv420p[vout]"
        else:
            v_chain: list[str] = [f"fps={target_fps}"]
            if has_crop:
                w_ratio = max(0.05, 1.0 - (c_left + c_right) / 100.0)
                h_ratio = max(0.05, 1.0 - (c_top + c_bottom) / 100.0)
                x_ratio = c_left / 100.0
                y_ratio = c_top / 100.0
                v_chain.append(f"crop=iw*{w_ratio:.4f}:ih*{h_ratio:.4f}:iw*{x_ratio:.4f}:ih*{y_ratio:.4f}")

            scaled_box_w = max(2, round((target_w * mt_scale * mt_w) / 2) * 2)
            scaled_box_h = max(2, round((target_h * mt_scale * mt_h) / 2) * 2)
            v_chain.append(
                f"scale={scaled_box_w}:{scaled_box_h}:flags=lanczos:force_original_aspect_ratio={fit_mode}:force_divisible_by=2"
            )
            if enhance_colors:
                v_chain.append("eq=contrast=1.05:saturation=1.10,unsharp=3:3:0.5:3:3:0.0")
            if abs(rotate_deg) > 0.01:
                rad = rotate_deg * 3.141592653589793 / 180.0
                v_chain.append(f"format=rgba,rotate={rad:.6f}:c=none:ow=rotw({rad:.6f}):oh=roth({rad:.6f})")
            if opacity < 0.999:
                v_chain.append(f"format=rgba,colorchannelmixer=aa={max(0.0, opacity):.3f}")

            v_filters = ",".join(v_chain)
            filter_complex = (
                f"color=c=0x{bg_hex}:s={target_w}x{target_h}:r={target_fps}:d={max(0.5, duration)}[bg];"
                f"[0:v]{v_filters}[vid];"
                f"[bg][vid]overlay=(W-w)/2+({dx}):(H-h)/2+({dy}):shortest=1[comp];"
                f"[comp][1:v]overlay=0:0:shortest=1,format=yuv420p[vout]"
            )
        audio_args = ["-c:a", "aac", "-b:a", "256k"] if was_trimmed else ["-c:a", "copy"]

    encoder = await detect_hw_h264_encoder()
    for candidate in ([encoder, "libx264"] if encoder != "libx264" else ["libx264"]):
        cmd = [
            "ffmpeg",
            "-y",
            "-threads",
            "0",
            "-i",
            str(source_media),
            "-c:v",
            "libvpx-vp9",
            "-threads",
            "0",
            "-i",
            str(overlay_webm),
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-map",
            "0:a?",
            *_encoder_args(candidate, crf),
            "-pix_fmt",
            "yuv420p",
            "-fps_mode",
            "cfr",
            "-r",
            str(target_fps),
            *BT709_COLOR_FLAGS,
            *audio_args,
            "-movflags",
            "+faststart",
            str(output_path),
        ]
        proc = await run_cmd(cmd)
        if proc.returncode == 0:
            return
        if candidate == "libx264":
            raise RuntimeError(f"FFmpeg composite failed: {proc.stderr[-1500:]}")


async def export_remotion_mp4(
    input_path: Path,
    media_type: str,
    duration: float,
    output_path: Path,
    temp_dir: Path,
    words: list[WordItem],
    silences: list[SilenceItem],
    style: StyleConfig,
    apply_auto_trim: bool = True,
    resolution: str = "1080p",
    enhance_colors: bool = True,
    progress_cb: Optional[Callable[[dict[str, Any]], None]] = None,
    cancel_event: Optional[asyncio.Event] = None,
) -> float:
    keep_segments = compute_keep_segments(duration, words, silences, apply_auto_trim)
    remapped_words = remap_words_for_export(words, keep_segments, apply_auto_trim)
    trimmed_duration = round(sum(e - s for s, e in keep_segments), 3)

    if cancel_event and cancel_event.is_set():
        raise asyncio.CancelledError("Export cancelled by user")

    # Smart container RAM guard: low-RAM hosts (e.g. Render Free 512MB) use fast FFmpeg .ass engine
    # automatically so exports succeed reliably without Chromium OOM crashes.
    container_ram_mb = get_container_memory_mb()
    force_remotion = os.getenv("REMOTION_FORCE", "0") == "1"
    if not force_remotion and container_ram_mb <= 1024:
        print(
            f"[EXPORT] Low-RAM environment detected ({container_ram_mb} MB <= 1024 MB). "
            "Using styled FFmpeg .ass engine for zero-crash export."
        )
        if progress_cb:
            progress_cb({"status": "compositing", "percent": 40, "etaSeconds": 8})
        return await export_burned_mp4(
            input_path=input_path,
            media_type=media_type,
            duration=duration,
            output_path=output_path,
            temp_dir=temp_dir,
            words=words,
            silences=silences,
            style=style,
            apply_auto_trim=apply_auto_trim,
            resolution=resolution,
            enhance_colors=enhance_colors,
            low_ram_mode=True,
        )

    trimmed_media = await trim_media_only(
        input_path=input_path,
        media_type=media_type,
        duration=duration,
        temp_dir=temp_dir,
        keep_segments=keep_segments,
        stem=output_path.stem,
    )
    was_trimmed = trimmed_media != input_path

    source_probe = await probe_media(trimmed_media) if media_type == "video" else {"fps": 30, "width": 0, "height": 0}
    target_fps = int(source_probe.get("fps") or 30)
    target_w, target_h = get_target_dimensions(
        style.aspectRatio,
        resolution,
        int(source_probe.get("width") or 0),
        int(source_probe.get("height") or 0),
    )

    total_frames_est = max(target_fps, int(round(max(0.5, trimmed_duration) * target_fps)))
    if progress_cb:
        progress_cb({
            "status": "rendering",
            "currentFrame": 0,
            "totalFrames": total_frames_est,
            "percent": 0,
            "renderFps": 0,
            "etaSeconds": 0,
        })

    overlay_webm = temp_dir / f"{output_path.stem}_overlay.webm"
    props_path = temp_dir / f"{output_path.stem}_props.json"
    props_payload = {
        "mediaType": media_type,
        "mediaUrl": "",
        "exportOverlayOnly": True,
        "duration": max(0.5, trimmed_duration),
        "fps": target_fps,
        "resolution": resolution,
        "sourceWidth": int(source_probe.get("width") or 0),
        "sourceHeight": int(source_probe.get("height") or 0),
        "words": [w.model_dump() for w in remapped_words],
        "styleConfig": style.model_dump(),
        "canvasBg": style.canvasBg,
    }
    props_path.write_text(json.dumps(props_payload), encoding="utf-8")

    frontend_dir = Path(__file__).resolve().parent.parent.parent.parent / "frontend"
    render_script = frontend_dir / "remotion" / "render.mjs"
    if not render_script.exists():
        print(f"[EXPORT] Remotion script missing at {render_script}; falling back to FFmpeg .ass")
        return await export_burned_mp4(
            input_path=input_path,
            media_type=media_type,
            duration=duration,
            output_path=output_path,
            temp_dir=temp_dir,
            words=words,
            silences=silences,
            style=style,
            apply_auto_trim=apply_auto_trim,
            resolution=resolution,
            enhance_colors=enhance_colors,
            low_ram_mode=True,
        )

    def _on_line(line: str) -> None:
        if not progress_cb:
            return
        marker = "[REMOTION_PROGRESS]"
        idx = line.find(marker)
        if idx == -1:
            return
        raw_json = line[idx + len(marker):].strip()
        try:
            data = json.loads(raw_json)
            progress_cb({
                "status": "rendering",
                "currentFrame": int(data.get("currentFrame", 0)),
                "totalFrames": int(data.get("totalFrames", total_frames_est)),
                "percent": min(95, int(data.get("percent", 0))),
                "renderFps": int(data.get("renderFps", 0)),
                "etaSeconds": int(data.get("etaSeconds", 0)),
            })
        except json.JSONDecodeError:
            pass

    cmd = [
        "node",
        str(render_script),
        str(props_path),
        str(overlay_webm),
    ]
    res_mult = 2.5 if resolution.lower() == "4k" else (1.5 if resolution.lower() == "2k" else 1.0)
    dynamic_timeout = max(300.0, trimmed_duration * 10.0 * res_mult)
    try:
        proc = await run_cmd_with_progress(
            cmd,
            on_stdout_line=_on_line,
            cancel_event=cancel_event,
            timeout_seconds=dynamic_timeout,
        )
        if proc.returncode != 0:
            raise RuntimeError(f"Remotion overlay render failed (exit {proc.returncode}): {proc.stderr[-1500:]}")

        if cancel_event and cancel_event.is_set():
            raise asyncio.CancelledError("Export cancelled by user")

        if progress_cb:
            progress_cb({
                "status": "compositing",
                "currentFrame": total_frames_est,
                "totalFrames": total_frames_est,
                "percent": 96,
                "etaSeconds": 2,
            })

        await composite_overlay_ffmpeg(
            source_media=trimmed_media,
            overlay_webm=overlay_webm,
            output_path=output_path,
            media_type=media_type,
            duration=trimmed_duration,
            target_w=target_w,
            target_h=target_h,
            target_fps=target_fps,
            style=style,
            resolution=resolution,
            enhance_colors=enhance_colors,
            was_trimmed=was_trimmed,
            source_w=int(source_probe.get("width") or 0),
            source_h=int(source_probe.get("height") or 0),
        )
        return trimmed_duration
    except asyncio.CancelledError:
        raise
    except Exception as exc:
        print(f"[EXPORT] Remotion failed ({exc}); falling back to styled FFmpeg .ass engine.")
        if progress_cb:
            progress_cb({"status": "compositing", "percent": 50, "etaSeconds": 8})
        return await export_burned_mp4(
            input_path=input_path,
            media_type=media_type,
            duration=duration,
            output_path=output_path,
            temp_dir=temp_dir,
            words=words,
            silences=silences,
            style=style,
            apply_auto_trim=apply_auto_trim,
            resolution=resolution,
            enhance_colors=enhance_colors,
            low_ram_mode=True,
        )
    finally:
        for tmp_file in (overlay_webm, props_path):
            try:
                tmp_file.unlink(missing_ok=True)
            except OSError:
                pass
        if was_trimmed:
            try:
                trimmed_media.unlink(missing_ok=True)
            except OSError:
                pass
