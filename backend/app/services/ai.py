import asyncio
import json
import re
import subprocess
from pathlib import Path
from typing import Optional

import httpx
from pydantic import BaseModel

from app.config import settings
from app.schemas import SilenceItem, WordItem


FILLER_WORDS = {
    "um",
    "uh",
    "uhh",
    "umm",
    "ah",
    "ahh",
    "er",
    "erm",
    "hmm",
    "matlab",
    "yani",
    "basically",
    "actually",
    "literally",
}

ROMANIZED_LABEL_MAP = {
    "hindi": "Hinglish (Hindi written in Roman/Latin script)",
    "telugu": "Telugish (Telugu written in Roman/Latin script)",
    "tamil": "Tanglish (Tamil written in Roman/Latin script)",
    "kannada": "Kannadish (Kannada written in Roman/Latin script)",
    "malayalam": "Manglish (Malayalam written in Roman/Latin script)",
    "bengali": "Bengalish (Bengali written in Roman/Latin script)",
    "punjabi": "Punjabish (Punjabi written in Roman/Latin script)",
    "gujarati": "Gujaratish (Gujarati written in Roman/Latin script)",
    "marathi": "Marathish (Marathi written in Roman/Latin script)",
}

TELUGU_ALIASES = {"te", "tel", "telugu", "telugish", "tel-roman"}

TELUGU_WHISPER_PROMPT = (
    "నమస్కారం, ఈ వీడియోలో మనం తెలుగు మరియు English కలిపి మాట్లాడుతున్నాము. "
    "Please transcribe accurately in Telugu script with English words kept in English."
)

# gemini-2.5-flash is deprecated for newer keys (404); gemini-3.5-flash is the live Flash model
# with gemini-3.5-flash-lite as fallback when 3.5-flash is temporarily unavailable.
GEMINI_MODEL_CANDIDATES = ("gemini-3.5-flash", "gemini-3.5-flash-lite")

# Up to ~1 minute of speech (~120-220 words) fits in a single Gemini call,
# avoiding chunk rate-limit drops and giving full-video grammar context.
GEMINI_BATCH_SIZE = 180
TELUGU_CHUNK_SECONDS = 12.0
LONG_AUDIO_CHUNK_SECONDS = 25.0
UNCOVERED_GAP_THRESHOLD = 2.5


class _StructuredCaptionWord(BaseModel):
    id: str
    text: str
    start: float
    end: float


def _is_telugu_language(language: Optional[str]) -> bool:
    if not language:
        return False
    norm = language.strip().lower()
    return norm in TELUGU_ALIASES or norm.startswith("tel")


def _normalize_whisper_language(language: Optional[str]) -> Optional[str]:
    if not language or language.strip().lower() == "auto":
        return None
    norm = language.strip().lower()
    if _is_telugu_language(norm):
        return "te"
    return norm[:2]


def _contains_telugu_script(words: list[WordItem]) -> bool:
    return any(re.search(r"[\u0c00-\u0c7f]", w.originalText or w.text) for w in words)


def _strip_iast_diacritics(text: str) -> str:
    """Guardrail to keep conversational Telugish free of academic IAST diacritics."""
    replacements = str.maketrans({
        "ā": "aa", "Ā": "AA",
        "ī": "ee", "Ī": "EE",
        "ū": "oo", "Ū": "OO",
        "ṭ": "t", "Ṭ": "T",
        "ḍ": "d", "Ḍ": "D",
        "ṇ": "n", "Ṇ": "N",
        "ś": "sh", "Ś": "SH",
        "ṣ": "sh", "Ṣ": "SH",
        "ṃ": "m", "Ṃ": "M",
        "ḥ": "h", "Ḥ": "H",
        "ṛ": "ri", "Ṛ": "RI",
    })
    return text.translate(replacements)


def _build_demo_words(duration: float, language: str) -> tuple[str, list[WordItem]]:
    """Deterministic fallback transcript when no Whisper API key or local model is available."""
    lang = "telugu" if _is_telugu_language(language) else (language if language != "auto" else "english")
    samples: dict[str, list[tuple[str, str]]] = {
        "telugu": [
            ("నమస్కారం", "Namaskaram"),
            ("ఫ్రెండ్స్,", "friends,"),
            ("ఈరోజు", "eroju"),
            ("మనం", "manam"),
            ("అంటే", "ante"),
            ("వీడియో", "video"),
            ("ఎడిటింగ్", "editing"),
            ("ఎలా", "ela"),
            ("చేయాలో", "cheyalo"),
            ("చూద్దాం.", "chuddam."),
        ],
        "hindi": [
            ("नमस्ते", "Namaste"),
            ("दोस्तों,", "dosto,"),
            ("आज", "aaj"),
            ("हम", "hum"),
            ("मतलब", "matlab"),
            ("कंटेंट", "content"),
            ("क्रिएशन", "creation"),
            ("के", "ke"),
            ("बारे", "baare"),
            ("में", "mein"),
            ("बात", "baat"),
            ("करेंगे।", "karenge."),
        ],
        "tamil": [
            ("வணக்கம்", "Vanakkam"),
            ("நண்பர்களே,", "nanbargale,"),
            ("இன்னைக்கு", "innaiku"),
            ("நம்ம", "namma"),
            ("சூப்பர்", "super"),
            ("வீடியோ", "video"),
            ("பார்க்கலாம்.", "paarkalam."),
        ],
    }
    default_seq = [
        ("Welcome", "Welcome"),
        ("back", "back"),
        ("creators!", "creators!"),
        ("Um", "Um"),
        ("today", "today"),
        ("we", "we"),
        ("are", "are"),
        ("building", "building"),
        ("word-timed", "word-timed"),
        ("captions", "captions"),
        ("automatically.", "automatically."),
    ]
    seq = samples.get(lang.lower(), default_seq)
    usable_dur = max(2.0, min(duration or 8.0, 20.0))
    step = usable_dur / max(1, len(seq))
    words: list[WordItem] = []
    for i, (orig, _) in enumerate(seq):
        s = round(i * step + 0.08, 3)
        e = round(min(usable_dur, (i + 1) * step - 0.05), 3)
        words.append(
            WordItem(
                id=f"w_{i + 1}",
                text=orig,
                originalText=orig,
                start=s,
                end=max(s + 0.12, e),
                isFiller=False,
                isCut=False,
                cutReason=None,
            )
        )
    return lang, words


def _slice_audio_to_mp3_sync(
    audio_path: Path, out_mp3: Path, start: Optional[float] = None, end: Optional[float] = None
) -> bool:
    cmd = ["ffmpeg", "-y"]
    if start is not None:
        cmd.extend(["-ss", f"{max(0.0, start):.3f}"])
    if end is not None:
        cmd.extend(["-to", f"{max(0.0, end):.3f}"])
    cmd.extend([
        "-i", str(audio_path),
        "-ac", "1", "-ar", "16000", "-b:a", "64k",
        str(out_mp3),
    ])
    proc = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return proc.returncode == 0 and out_mp3.exists() and out_mp3.stat().st_size > 256


async def _prepare_upload_audio(audio_path: Path) -> tuple[Path, Optional[Path]]:
    if audio_path.suffix.lower() == ".wav":
        temp_mp3 = audio_path.with_suffix(".mp3")
        ok = await asyncio.to_thread(_slice_audio_to_mp3_sync, audio_path, temp_mp3)
        if ok:
            return temp_mp3, temp_mp3
    return audio_path, None


def _distribute_span_proportionally(
    words_slice: list[WordItem],
    span_start: float,
    span_end: float,
    min_word_dur: float = 0.08,
) -> list[WordItem]:
    """Slice [span_start, span_end] across words proportionally by character count."""
    n = len(words_slice)
    if n == 0:
        return []
    span_start = max(0.0, float(span_start))
    available = max(float(span_end) - span_start, n * min_word_dur)
    weights = [max(1, len(re.sub(r"\s+", "", w.originalText or w.text))) for w in words_slice]
    total_w = float(sum(weights))

    extra = max(0.0, available - n * min_word_dur)
    cursor = span_start
    out: list[WordItem] = []
    for i, w in enumerate(words_slice):
        dur = min_word_dur + extra * (weights[i] / total_w)
        s = round(cursor, 3)
        e = round(cursor + dur, 3)
        if e < round(s + min_word_dur, 3):
            e = round(s + min_word_dur, 3)
        out.append(w.model_copy(update={"start": s, "end": e}))
        cursor = e
    return out


def _split_segment_text_into_words(
    seg: dict, start_id: int, min_word_dur: float = 0.08
) -> list[WordItem]:
    seg_text = str(seg.get("text", "")).strip()
    tokens = [t for t in seg_text.split() if t]
    if not tokens:
        return []
    seg_start = max(0.0, float(seg.get("start", 0.0)))
    seg_end = float(seg.get("end", seg_start + max(0.5, len(tokens) * 0.25)))
    if seg_end <= seg_start + 0.05:
        seg_end = seg_start + max(0.5, len(tokens) * 0.25)
    chunk = [
        WordItem(
            id=f"w_{start_id + j}",
            text=tok,
            originalText=tok,
            start=seg_start,
            end=seg_end,
        )
        for j, tok in enumerate(tokens)
    ]
    return _distribute_span_proportionally(chunk, seg_start, seg_end, min_word_dur)


def normalize_word_timestamps(
    segments: list[dict],
    words: list[WordItem],
    total_duration: Optional[float] = None,
    min_word_dur: float = 0.08,
    min_valid_dur: float = 0.06,
) -> list[WordItem]:
    """
    Guarantee distinct, strictly monotonic word-level timestamps within parent segments:
    1. If Whisper returned segments without distinct word timestamps, split segment.text
       and distribute [segment.start, segment.end] proportionally by character count.
    2. Repair runs of words sharing identical start/end, tiny (< 0.06s) durations, or
       squished early-segment compression by distributing strictly within the parent
       segment's [segment.start, segment.end] bounds.
    3. Cap extreme single-word silence stretches (> 1.8s) so playhead never freezes.
    4. Enforce word.end >= word.start + 0.08 and words[i].start >= words[i-1].end.
    """
    seg_list = [
        s for s in (segments or [])
        if isinstance(s, dict) and float(s.get("end", 0.0)) > float(s.get("start", 0.0))
    ]
    seg_list.sort(key=lambda s: float(s.get("start", 0.0)))

    # Step 1: Build words from segments if Whisper omitted words list completely.
    if not words and seg_list:
        rebuilt: list[WordItem] = []
        for seg in seg_list:
            rebuilt.extend(_split_segment_text_into_words(seg, len(rebuilt) + 1, min_word_dur))
        words = rebuilt

    if not words:
        return []

    # Step 2: If we have parent segments, check per-segment for squished/duplicate word runs
    # or segments completely missing from `words` (never discard segment.text!).
    if seg_list:
        by_seg: dict[int, list[WordItem]] = {idx: [] for idx in range(len(seg_list))}
        unassigned: list[WordItem] = []
        for w in words:
            mid = (w.start + w.end) * 0.5
            placed = False
            for idx, seg in enumerate(seg_list):
                ss = float(seg["start"])
                se = float(seg["end"])
                if ss - 0.12 <= mid <= se + 0.12:
                    by_seg[idx].append(w)
                    placed = True
                    break
            if not placed:
                unassigned.append(w)

        repaired: list[WordItem] = []
        for idx, seg in enumerate(seg_list):
            ss = max(0.0, float(seg["start"]))
            se = float(seg["end"])
            seg_dur = se - ss
            seg_words = by_seg[idx]
            if not seg_words:
                # Segment has text but zero words mapped to it — recover it!
                repaired.extend(_split_segment_text_into_words(seg, len(repaired) + 1, min_word_dur))
                continue

            # Detect squished compression (e.g., 10+ words crammed into tiny start of a long segment)
            tiny_count = sum(1 for w in seg_words if (w.end - w.start) < min_valid_dur)
            covered_span = max(w.end for w in seg_words) - min(w.start for w in seg_words)
            is_squished = (
                len(seg_words) >= 4
                and seg_dur >= 2.0
                and covered_span < seg_dur * 0.40
            )
            has_dups = any(
                abs(seg_words[k].start - seg_words[k - 1].start) < 0.02
                and abs(seg_words[k].end - seg_words[k - 1].end) < 0.02
                for k in range(1, len(seg_words))
            )
            if is_squished or has_dups or tiny_count > max(1, len(seg_words) // 3):
                repaired.extend(_distribute_span_proportionally(seg_words, ss, se, min_word_dur))
            else:
                # Clamp slightly outside words strictly inside this segment's window
                clamped = []
                for w in seg_words:
                    ws = max(ss, min(w.start, se))
                    we = max(ws, min(w.end, se))
                    clamped.append(w.model_copy(update={"start": round(ws, 3), "end": round(we, 3)}))
                repaired.extend(clamped)

        # Keep any words that fell outside reported segments (sorted by start)
        repaired.extend(unassigned)
        repaired.sort(key=lambda w: w.start)
        working = repaired
    else:
        working = list(words)

    # Step 3: Repair any remaining tiny/duplicate runs without segments.
    i = 0
    n = len(working)
    while i < n:
        w = working[i]
        dt = w.end - w.start
        shares_with_next = (
            i + 1 < n
            and abs(working[i + 1].start - w.start) < 0.02
            and abs(working[i + 1].end - w.end) < 0.02
        )
        if dt < min_valid_dur or shares_with_next:
            j = i + 1
            while j < n:
                wj = working[j]
                same_span = abs(wj.start - w.start) < 0.05 and abs(wj.end - w.end) < 0.05
                tiny = (wj.end - wj.start) < min_valid_dur
                if same_span or tiny:
                    j += 1
                else:
                    break
            run = working[i:j]
            span_start = run[0].start
            next_start = working[j].start if j < n else (total_duration or (span_start + len(run) * 0.25))
            span_end = max(run[-1].end, min(next_start, span_start + len(run) * 0.35))
            working[i:j] = _distribute_span_proportionally(run, span_start, span_end, min_word_dur)
            i = j
        else:
            i += 1

    # Step 4: Cap extreme single-word silence stretches & enforce strict monotonicity + sequential IDs.
    normalized: list[WordItem] = []
    prev_end = 0.0
    for idx, w in enumerate(working):
        s = max(0.0, round(float(w.start), 3))
        e = round(float(w.end), 3)

        if idx > 0 and s < prev_end:
            s = prev_end

        if e - s < min_word_dur:
            e = round(s + min_word_dur, 3)

        word_len = max(1, len(re.sub(r"\s+", "", w.originalText or w.text)))
        natural_cap = round(max(0.95, min(1.8, word_len * 0.14)), 3)
        if e - s > natural_cap:
            e = round(s + natural_cap, 3)

        if total_duration and total_duration > 0:
            if s >= total_duration:
                s = round(max(prev_end, total_duration - min_word_dur), 3)
            if e > total_duration and s + min_word_dur <= total_duration:
                e = round(total_duration, 3)

        prev_end = e
        normalized.append(
            w.model_copy(
                update={
                    "id": f"w_{idx + 1}",
                    "start": s,
                    "end": e,
                }
            )
        )
    return normalized


async def _post_whisper_transcription(
    upload_path: Path,
    provider: str,
    lang_code: Optional[str],
    prompt: Optional[str] = None,
) -> dict:
    if provider == "groq":
        url = "https://api.groq.com/openai/v1/audio/transcriptions"
        api_key = settings.groq_api_key
        model = "whisper-large-v3"
    else:
        url = "https://api.openai.com/openai/v1/audio/transcriptions"
        api_key = settings.openai_api_key
        model = "whisper-1"

    data: dict[str, object] = {
        "model": model,
        "response_format": "verbose_json",
        "timestamp_granularities[]": ["word", "segment"],
        "temperature": "0",
    }
    if lang_code:
        data["language"] = lang_code
    if prompt:
        data["prompt"] = prompt

    async with httpx.AsyncClient(timeout=180.0) as client:
        with upload_path.open("rb") as f:
            mime = "audio/mpeg" if upload_path.suffix.lower() == ".mp3" else "audio/wav"
            files = {"file": (upload_path.name, f, mime)}
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {api_key}"},
                data=data,
                files=files,
            )
        resp.raise_for_status()
        return resp.json()


def _parse_whisper_words(
    payload: dict, total_duration: Optional[float] = None, offset: float = 0.0
) -> tuple[list[dict], list[WordItem]]:
    raw_words = payload.get("words") or []
    raw_segments = payload.get("segments") or []

    shifted_segs: list[dict] = []
    for seg in raw_segments:
        if not isinstance(seg, dict):
            continue
        shifted_segs.append({
            "start": round(float(seg.get("start", 0.0)) + offset, 3),
            "end": round(float(seg.get("end", 0.0)) + offset, 3),
            "text": str(seg.get("text", "")),
        })

    words: list[WordItem] = []
    for idx, w in enumerate(raw_words):
        token = str(w.get("word", "")).strip()
        if not token:
            continue
        words.append(
            WordItem(
                id=f"w_{idx + 1}",
                text=token,
                originalText=token,
                start=round(float(w.get("start", 0.0)) + offset, 3),
                end=round(float(w.get("end", 0.0)) + offset, 3),
            )
        )

    # Always recover words from segment.text if Whisper returned segments without words
    if not words and shifted_segs:
        for seg in shifted_segs:
            words.extend(_split_segment_text_into_words(seg, len(words) + 1))

    dur = (total_duration + offset) if total_duration else None
    if dur is None and payload.get("duration"):
        dur = float(payload["duration"]) + offset
    return shifted_segs, words


async def _transcribe_slice_gemini_audio(
    mp3_path: Path, slice_start: float, slice_end: float, language: str
) -> list[WordItem]:
    """Multimodal Gemini audio fallback when Whisper drops a non-silent speech window."""
    if not settings.gemini_api_key or not mp3_path.exists():
        return []
    from google import genai
    from google.genai import types

    audio_bytes = mp3_path.read_bytes()
    lang_hint = "Telugu (mixing English words in English spelling)" if _is_telugu_language(language) else language
    prompt = (
        f"Transcribe every spoken word in this audio clip accurately in {lang_hint}. "
        "Return ONLY a JSON array of word strings in exact spoken order (e.g. [\"hello\", \"world\"]). "
        "Do NOT summarize, skip phrases, or add commentary."
    )
    client = genai.Client(api_key=settings.gemini_api_key)
    for model_name in GEMINI_MODEL_CANDIDATES:
        try:
            resp = await asyncio.to_thread(
                client.models.generate_content,
                model=model_name,
                contents=[
                    types.Part.from_bytes(data=audio_bytes, mime_type="audio/mp3"),
                    prompt,
                ],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.0,
                ),
            )
            raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", (resp.text or "").strip(), flags=re.I)
            tokens = json.loads(raw)
            if isinstance(tokens, list):
                clean = [str(t).strip() for t in tokens if str(t).strip()]
                if clean:
                    items = [
                        WordItem(id=f"w_{i + 1}", text=tok, originalText=tok, start=slice_start, end=slice_end)
                        for i, tok in enumerate(clean)
                    ]
                    return _distribute_span_proportionally(items, slice_start, slice_end)
        except Exception:
            continue
    return []


def _find_uncovered_speech_windows(
    duration: float,
    words: list[WordItem],
    silences: list[SilenceItem],
    min_gap: float = UNCOVERED_GAP_THRESHOLD,
) -> list[tuple[float, float]]:
    """Compare covered word intervals against non-silent audio intervals."""
    if duration <= 0:
        return []

    # Build non-silent intervals from FFmpeg silencedetect output
    sil_sorted = sorted(
        [(max(0.0, s.start), min(duration, s.end)) for s in silences if s.end > s.start]
    )
    speech_spans: list[tuple[float, float]] = []
    cursor = 0.0
    for s_start, s_end in sil_sorted:
        if s_start - cursor > 0.2:
            speech_spans.append((cursor, s_start))
        cursor = max(cursor, s_end)
    if duration - cursor > 0.2:
        speech_spans.append((cursor, duration))

    # Build merged covered word intervals (padded slightly by 0.25s)
    cov = sorted([(max(0.0, w.start - 0.25), min(duration, w.end + 0.25)) for w in words])
    merged_cov: list[tuple[float, float]] = []
    for cs, ce in cov:
        if merged_cov and cs <= merged_cov[-1][1] + 0.2:
            merged_cov[-1] = (merged_cov[-1][0], max(merged_cov[-1][1], ce))
        else:
            merged_cov.append((cs, ce))

    gaps: list[tuple[float, float]] = []
    for sp_s, sp_e in speech_spans:
        cur = sp_s
        for cs, ce in merged_cov:
            if ce <= cur:
                continue
            if cs >= sp_e:
                break
            if cs - cur >= min_gap:
                gaps.append((round(cur, 3), round(cs, 3)))
            cur = max(cur, ce)
        if sp_e - cur >= min_gap:
            gaps.append((round(cur, 3), round(sp_e, 3)))
    return gaps


async def _transcribe_chunk_best(
    audio_path: Path,
    provider: str,
    start: float,
    end: float,
    lang_code: Optional[str],
    chunk_idx: int,
) -> tuple[str, list[dict], list[WordItem]]:
    """Transcribe one audio window with segment+word granularity and Telugu prompt fallback."""
    chunk_mp3 = audio_path.parent / f"{audio_path.stem}_ch{chunk_idx}.mp3"
    ok = await asyncio.to_thread(_slice_audio_to_mp3_sync, audio_path, chunk_mp3, start, end)
    if not ok:
        return (lang_code or "english"), [], []

    chunk_dur = max(0.2, end - start)
    try:
        # For Telugu, try without prompt first (avoids mid-chunk prompt drops/hallucinations),
        # and if sparse, retry with the Telugu/English code-switching prompt and pick the richer result.
        payload_main = await _post_whisper_transcription(
            chunk_mp3, provider, lang_code=lang_code, prompt=None
        )
        segs_main, words_main = _parse_whisper_words(payload_main, total_duration=chunk_dur, offset=start)
        detected = str(payload_main.get("language") or (lang_code or "english"))

        best_segs, best_words = segs_main, words_main
        if lang_code == "te" and len(words_main) < max(4, int(chunk_dur * 0.9)):
            try:
                payload_p = await _post_whisper_transcription(
                    chunk_mp3, provider, lang_code="te", prompt=TELUGU_WHISPER_PROMPT
                )
                segs_p, words_p = _parse_whisper_words(payload_p, total_duration=chunk_dur, offset=start)
                if len(words_p) > len(best_words):
                    best_segs, best_words = segs_p, words_p
            except Exception:
                pass

        return detected, best_segs, best_words
    finally:
        chunk_mp3.unlink(missing_ok=True)


async def _transcribe_groq_or_openai(
    audio_path: Path,
    language: str,
    provider: str,
    duration: float = 0.0,
    silences: Optional[list[SilenceItem]] = None,
) -> tuple[str, list[WordItem]]:
    lang_code = _normalize_whisper_language(language)
    actual_dur = duration or 0.0
    all_segs: list[dict] = []
    all_words: list[WordItem] = []
    detected_lang = "telugu" if lang_code == "te" else (language if language != "auto" else "english")

    # Chunk Telugu (and any audio > 20s) into tight windows to stop Whisper from dropping middle segments.
    chunk_size = TELUGU_CHUNK_SECONDS if lang_code == "te" else LONG_AUDIO_CHUNK_SECONDS
    use_chunking = (lang_code == "te" and actual_dur > 14.0) or (actual_dur > 25.0)

    if use_chunking:
        t = 0.0
        idx = 0
        while t < actual_dur - 0.15:
            end = min(actual_dur, t + chunk_size)
            det, segs, ws = await _transcribe_chunk_best(
                audio_path, provider, t, end, lang_code=lang_code, chunk_idx=idx
            )
            if idx == 0 and lang_code is None:
                detected_lang = det
                if _is_telugu_language(det) or _contains_telugu_script(ws):
                    lang_code = "te"
                    detected_lang = "telugu"
                    chunk_size = TELUGU_CHUNK_SECONDS
                    end = min(actual_dur, t + chunk_size)
                    _, segs, ws = await _transcribe_chunk_best(
                        audio_path, provider, t, end, lang_code="te", chunk_idx=idx
                    )
            all_segs.extend(segs)
            all_words.extend(ws)
            print(f"[TRANSCRIBE] Chunk {idx} [{t:.2f}s->{end:.2f}s]: segs={len(segs)} words={len(ws)}")
            t = end
            idx += 1
    else:
        upload_path, temp_mp3 = await _prepare_upload_audio(audio_path)
        try:
            payload = await _post_whisper_transcription(
                upload_path,
                provider,
                lang_code=lang_code,
                prompt=TELUGU_WHISPER_PROMPT if lang_code == "te" else None,
            )
            detected_lang = str(
                payload.get("language") or (language if language != "auto" else "english")
            )
            all_segs, all_words = _parse_whisper_words(payload, total_duration=actual_dur or None)

            if lang_code is None and (
                _is_telugu_language(detected_lang) or _contains_telugu_script(all_words)
            ):
                lang_code = "te"
                detected_lang = "telugu"
                payload_te = await _post_whisper_transcription(
                    upload_path, provider, lang_code="te", prompt=None
                )
                te_segs, te_words = _parse_whisper_words(payload_te, total_duration=actual_dur or None)
                if len(te_words) >= len(all_words):
                    all_segs, all_words = te_segs, te_words
        finally:
            if temp_mp3 and temp_mp3.exists():
                temp_mp3.unlink(missing_ok=True)

    if lang_code == "te":
        detected_lang = "telugu"

    # Uncovered speech gap fallback pass (compare against FFmpeg non-silent speech intervals)
    if actual_dur > 0:
        # Normalize first so Whisper-stretched words (e.g. 21s span) don't mask real uncovered gaps
        all_words = normalize_word_timestamps(all_segs, all_words, total_duration=actual_dur or None)
        sil_list = silences if silences is not None else []
        gaps = _find_uncovered_speech_windows(actual_dur, all_words, sil_list, UNCOVERED_GAP_THRESHOLD)
        for g_idx, (gs, ge) in enumerate(gaps):
            print(f"[TRANSCRIBE] Filling uncovered speech gap [{gs:.2f}s->{ge:.2f}s] ({ge-gs:.2f}s)")
            gap_mp3 = audio_path.parent / f"{audio_path.stem}_gap{g_idx}.mp3"
            if not await asyncio.to_thread(_slice_audio_to_mp3_sync, audio_path, gap_mp3, gs, ge):
                continue
            try:
                gap_words: list[WordItem] = []
                gap_segs: list[dict] = []
                try:
                    p_gap = await _post_whisper_transcription(
                        gap_mp3, provider, lang_code=lang_code or "te", prompt=None
                    )
                    gap_segs, gap_words = _parse_whisper_words(p_gap, total_duration=ge - gs, offset=gs)
                except Exception:
                    pass

                # If Whisper still dropped this active speech gap, use Gemini multimodal audio fallback
                if len(gap_words) < max(2, int((ge - gs) * 0.5)):
                    gem_words = await _transcribe_slice_gemini_audio(gap_mp3, gs, ge, detected_lang)
                    if len(gem_words) > len(gap_words):
                        gap_words = gem_words
                        gap_segs = [{"start": gs, "end": ge, "text": " ".join(w.text for w in gem_words)}]
                        print(f"[TRANSCRIBE] Gemini audio fallback recovered {len(gem_words)} words in [{gs:.2f}s->{ge:.2f}s]")

                if gap_words:
                    all_segs.extend(gap_segs)
                    all_words.extend(gap_words)
            finally:
                gap_mp3.unlink(missing_ok=True)

    all_segs.sort(key=lambda s: float(s.get("start", 0.0)))
    all_words.sort(key=lambda w: w.start)
    normalized = normalize_word_timestamps(all_segs, all_words, total_duration=actual_dur or None)
    if normalized:
        print(
            f"[TRANSCRIBE] Coverage complete: lang={detected_lang} words={len(normalized)} "
            f"span=[{normalized[0].start:.2f}s -> {normalized[-1].end:.2f}s] / {actual_dur:.2f}s"
        )
    return detected_lang, normalized


def _transcribe_faster_whisper_sync(audio_path: Path, language: str) -> tuple[str, list[WordItem]]:
    from faster_whisper import WhisperModel

    model = WhisperModel("base", device="cpu", compute_type="int8")
    lang_arg = _normalize_whisper_language(language)
    prompt_arg = TELUGU_WHISPER_PROMPT if lang_arg == "te" else None
    segments, info = model.transcribe(
        str(audio_path),
        language=lang_arg,
        initial_prompt=prompt_arg,
        word_timestamps=True,
    )
    words: list[WordItem] = []
    seg_dicts: list[dict] = []
    idx = 0
    for seg in segments:
        seg_dicts.append({
            "start": float(seg.start),
            "end": float(seg.end),
            "text": str(getattr(seg, "text", "") or ""),
        })
        for w in getattr(seg, "words", []) or []:
            token = w.word.strip()
            if not token:
                continue
            idx += 1
            words.append(
                WordItem(
                    id=f"w_{idx}",
                    text=token,
                    originalText=token,
                    start=round(float(w.start), 3),
                    end=round(float(w.end), 3),
                )
            )
    words = normalize_word_timestamps(seg_dicts, words)
    detected_lang = (
        "telugu"
        if lang_arg == "te"
        else (getattr(info, "language", None) or (language if language != "auto" else "english"))
    )
    return detected_lang, words


async def transcribe_audio(
    audio_path: Path,
    duration: float,
    language: str = "auto",
    silences: Optional[list[SilenceItem]] = None,
) -> tuple[str, list[WordItem]]:
    provider = settings.transcription_provider.lower()

    if provider in ("auto", "groq") and settings.groq_api_key:
        try:
            return await _transcribe_groq_or_openai(
                audio_path, language, "groq", duration=duration, silences=silences
            )
        except Exception:
            if provider == "groq":
                raise

    if provider in ("auto", "openai") and settings.openai_api_key:
        try:
            return await _transcribe_groq_or_openai(
                audio_path, language, "openai", duration=duration, silences=silences
            )
        except Exception:
            if provider == "openai":
                raise

    if provider in ("auto", "faster-whisper"):
        try:
            detected, words = await asyncio.to_thread(
                _transcribe_faster_whisper_sync, audio_path, language
            )
            if words:
                return detected, words
        except Exception:
            pass

    return _build_demo_words(duration, language)


async def _call_gemini_json(
    prompt: str,
    *,
    system_instruction: Optional[str] = None,
    response_schema: Optional[object] = None,
    temperature: float = 0.1,
    max_retries: int = 3,
) -> Optional[dict | list]:
    if not settings.gemini_api_key:
        return None
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=settings.gemini_api_key)
    cfg_kwargs: dict[str, object] = {
        "response_mime_type": "application/json",
        "temperature": temperature,
    }
    if system_instruction:
        cfg_kwargs["system_instruction"] = system_instruction
    if response_schema is not None:
        cfg_kwargs["response_schema"] = response_schema
    # Disable thinking tokens on Flash models so caption JSON returns in ~2-5s instead of 40s+
    if hasattr(types, "ThinkingConfig"):
        cfg_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)

    for model_name in GEMINI_MODEL_CANDIDATES:
        for attempt in range(max_retries):
            try:
                response = await asyncio.to_thread(
                    client.models.generate_content,
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(**cfg_kwargs),
                )
                raw = (response.text or "").strip()
                raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.IGNORECASE).strip()
                return json.loads(raw)
            except Exception as exc:
                msg = str(exc)
                if any(code in msg for code in ("429", "503", "RESOURCE_EXHAUSTED", "UNAVAILABLE")):
                    await asyncio.sleep(1.5 * (2 ** attempt))
                    continue
                break
    return None


def _build_telugu_system_instruction(script_mode: str, target_language: Optional[str] = None) -> str:
    if script_mode == "romanized":
        mode_block = (
            "MODE: Natural Conversational Telugish (scriptMode == 'romanized').\n"
            "- Spell Telugu words the way native Telugu speakers naturally text on WhatsApp and Instagram.\n"
            "- Preferred examples: cheppesi, akkadatho, aagipokandi, anukuntaaru, evaro, edo, ante, enti, "
            "ela, enduku, ikkada, akkada, manam, meeru, vaallu, chestunna, vellanu, bagundi, chaalu, "
            "kanipistundi, cheyandi, pettandi, choodandi, telusu, ledu, kuda, idi, adi, naaku, meeku.\n"
            "- NEVER use stiff academic IAST diacritics (ā, ī, ū, ṭ, ḍ, ṇ, ś, ṣ). Use clean readable double "
            "vowels only where helpful for pronunciation clarity (aa, ee, oo, e.g., anukuntaaru, cheppaanu, meeru).\n"
            "- Preserve every spoken English loanword in standard clean English spelling (e.g., life, video, "
            "reels, camera, subscribe, comment, content, followers, link, bro, dude, actually, basically, "
            "Instagram, feature, post, symbol, click, plus, cool, app, screen, edit, template). NEVER output "
            "phonetic spellings like 'veediyo', 'kemeraa', 'instagamu', 'feechyula', or 'symbolu'."
        )
    elif script_mode in ("original", "native"):
        mode_block = (
            "MODE: Clean Native Telugu Script (తెలుగు లిపి).\n"
            "- Output properly spelled, natural Telugu Unicode script with accurate verb and noun inflections "
            "(e.g., చెప్పేసి, అక్కడతో, ఆగిపోకండి, అనుకుంటారు, ఎవరో, ఏదో, కనిపిస్తుంది, చాలు, మీరు, మనం).\n"
            "- Keep common English loanwords in clean standard English spelling inside the sentence "
            "(e.g., life, video, reels, camera, subscribe, comment, content, followers, link, Instagram, "
            "feature, post, symbol, click, cool) — do NOT mangle them into broken Telugu phonetics."
        )
    else:
        dest = target_language or "English"
        mode_block = (
            f"MODE: Translation into {dest}.\n"
            "- First mentally repair any garbled Telugu ASR words using sentence context, then translate cleanly "
            f"into natural {dest} while preserving exact 1-to-1 word slot alignment."
        )

    return (
        "You are an expert Telugu, Telugish, and Telugu-English code-switching caption editor.\n"
        "You receive a word-timed ASR transcript as an index-keyed JSON object `words` (`{\"0\": \"...\", \"1\": \"...\"}`).\n\n"
        "STRICT LINGUISTIC RULES:\n"
        "1. Contextual ASR Error Correction: Repair obvious speech-to-text phonetic errors using the surrounding "
        "Telugu sentence context (e.g., fixing misheard verb suffixes like -tunnanu, -kuntaaru, -pokandi, "
        "'zalu' -> 'chaalu', 'ganpistanhga' -> 'kanipistundi', 'instagamu' -> 'Instagram', 'feechyula' -> 'feature', "
        "'cheppesi', 'akkadatho', 'aagipokandi').\n"
        "2. Preserve English Loanwords in Clean English: Always keep spoken English words in standard English "
        "spelling (life, video, reels, camera, subscribe, comment, content, followers, link, bro, dude, actually, "
        "basically, Instagram, post, click, symbol, feature, cool). NEVER transliterate them phonetically.\n"
        "3. Exact 1-to-1 Index Key Mapping: Return a JSON object with the EXACT same string keys (\"0\", \"1\", ...). "
        "NEVER merge words, split words, drop keys, rename keys, or add extra keys. Every key maps to one string.\n"
        "4. Preserve punctuation cleanly if attached to a word.\n\n"
        f"{mode_block}"
    )


async def _process_telugu_words_batched(
    words: list[WordItem],
    script_mode: str,
    target_language: Optional[str] = None,
) -> list[WordItem]:
    """Send up to ~1 min of speech (180 words) in a single index-keyed Gemini request with retry/backoff."""
    if not words or not settings.gemini_api_key:
        return words

    system_instruction = _build_telugu_system_instruction(script_mode, target_language)
    updated_by_index: dict[int, str] = {}

    for start_idx in range(0, len(words), GEMINI_BATCH_SIZE):
        end_idx = min(len(words), start_idx + GEMINI_BATCH_SIZE)
        chunk = words[start_idx:end_idx]

        indexed_words = {
            str(local_i): (w.originalText or w.text)
            for local_i, w in enumerate(chunk)
        }
        expected_keys = list(indexed_words.keys())
        prompt = (
            "Correct ASR errors and convert EVERY value inside `words` following the system rules. "
            f"Return ONLY a JSON object with the EXACT same keys ({json.dumps(expected_keys)}). "
            "Do NOT drop, merge, rename, or add keys.\n"
            f"{json.dumps({'words': indexed_words}, ensure_ascii=False)}"
        )

        result = await _call_gemini_json(
            prompt,
            system_instruction=system_instruction,
            temperature=0.1,
            max_retries=3,
        )

        if isinstance(result, dict):
            source_map = result.get("words") if isinstance(result.get("words"), dict) else result
            for local_i, orig_word in enumerate(chunk):
                key = str(local_i)
                raw_val = source_map.get(key)
                txt = str(raw_val).strip() if raw_val is not None else ""
                if not txt:
                    txt = orig_word.originalText or orig_word.text
                elif script_mode == "romanized":
                    txt = _strip_iast_diacritics(txt)
                updated_by_index[start_idx + local_i] = txt
        else:
            # Mandatory fallback guarantee: NEVER drop words if Gemini fails or times out!
            for local_i, orig_word in enumerate(chunk):
                updated_by_index[start_idx + local_i] = orig_word.originalText or orig_word.text

    return [
        w.model_copy(update={"text": updated_by_index.get(i, w.originalText or w.text)})
        for i, w in enumerate(words)
    ]


async def transliterate_or_translate_words(
    words: list[WordItem],
    source_language: str,
    script_mode: str,
    target_language: Optional[str] = None,
) -> list[WordItem]:
    if not words:
        return words

    is_telugu = _is_telugu_language(source_language) or _contains_telugu_script(words)

    if is_telugu:
        if settings.gemini_api_key:
            return await _process_telugu_words_batched(words, script_mode, target_language)

    if script_mode in ("original", "native"):
        return words

    updated_by_index: dict[int, str] = {}
    if settings.gemini_api_key:
        for start_idx in range(0, len(words), GEMINI_BATCH_SIZE):
            end_idx = min(len(words), start_idx + GEMINI_BATCH_SIZE)
            chunk = words[start_idx:end_idx]
            indexed_words = {str(local_i): w.originalText for local_i, w in enumerate(chunk)}
            expected_keys = list(indexed_words.keys())

            if script_mode == "romanized":
                target_desc = ROMANIZED_LABEL_MAP.get(
                    source_language.lower(),
                    f"Romanized/Latin phonetic transliteration of {source_language}",
                )
                prompt = (
                    f"Transliterate each value into {target_desc}. "
                    f"Return ONLY a JSON object with the EXACT same keys ({json.dumps(expected_keys)}). "
                    "Keep English loanwords in standard English spelling. Do NOT drop or merge keys.\n"
                    f"{json.dumps({'words': indexed_words}, ensure_ascii=False)}"
                )
            else:
                dest_lang = target_language or "English"
                prompt = (
                    f"Translate each value into {dest_lang} preserving 1-to-1 alignment. "
                    f"Return ONLY a JSON object with the EXACT same keys ({json.dumps(expected_keys)}). "
                    "Do NOT drop or merge keys.\n"
                    f"{json.dumps({'words': indexed_words}, ensure_ascii=False)}"
                )

            result = await _call_gemini_json(prompt, temperature=0.1, max_retries=3)
            if isinstance(result, dict):
                source_map = result.get("words") if isinstance(result.get("words"), dict) else result
                for local_i, orig_word in enumerate(chunk):
                    raw_val = source_map.get(str(local_i))
                    txt = str(raw_val).strip() if raw_val is not None else ""
                    updated_by_index[start_idx + local_i] = txt or orig_word.originalText or orig_word.text
            else:
                for local_i, orig_word in enumerate(chunk):
                    updated_by_index[start_idx + local_i] = orig_word.originalText or orig_word.text

        return [
            w.model_copy(update={"text": updated_by_index.get(i, w.originalText or w.text)})
            for i, w in enumerate(words)
        ]

    fallback_roman = {
        "నమస్కారం": "Namaskaram",
        "ఫ్రెండ్స్,": "friends,",
        "ఈరోజు": "eroju",
        "మనం": "manam",
        "అంటే": "ante",
        "వీడియో": "video",
        "ఎడిటింగ్": "editing",
        "ఎలా": "ela",
        "చేయాలో": "cheyalo",
        "చూద్దాం.": "chuddam.",
        "नमस्ते": "Namaste",
        "दोस्तों,": "dosto,",
        "आज": "aaj",
        "हम": "hum",
        "मतलब": "matlab",
        "कंटेंट": "content",
        "क्रिएशन": "creation",
        "के": "ke",
        "बारे": "baare",
        "में": "mein",
        "बात": "baat",
        "करेंगे।": "karenge.",
        "வணக்கம்": "Vanakkam",
        "நண்பர்களே,": "nanbargale,",
        "இன்னைக்கு": "innaiku",
        "நம்ம": "namma",
        "சூப்பர்": "super",
        "வீடியோ": "video",
        "பார்க்கலாம்.": "paarkalam.",
    }
    return [
        w.model_copy(update={"text": fallback_roman.get(w.originalText, w.text)})
        for w in words
    ]


async def detect_auto_trim_cuts(words: list[WordItem]) -> list[WordItem]:
    if not words:
        return words

    gemini_cuts: dict[str, str] = {}
    if settings.gemini_api_key:
        compact = [{"id": w.id, "text": w.text} for w in words]
        prompt = (
            "Analyze this word-level transcript for Auto-Trim. Identify:\n"
            "1. Filler words (um, uh, ah, matlab, yani, basically, like when used as hesitation)\n"
            "2. False starts or repeated takes (consecutive duplicate words or restarted phrases)\n"
            "Return ONLY a JSON array of objects: {\"id\": \"w_1\", \"reason\": \"filler\" | \"repeat\"}. "
            "If none, return [].\n"
            f"Transcript:\n{json.dumps(compact, ensure_ascii=False)}"
        )
        res = await _call_gemini_json(prompt)
        if isinstance(res, list):
            for item in res:
                if isinstance(item, dict) and item.get("id"):
                    reason = str(item.get("reason", "filler"))
                    if reason not in ("filler", "repeat"):
                        reason = "filler"
                    gemini_cuts[str(item["id"])] = reason

    updated: list[WordItem] = []
    prev_clean = ""
    for w in words:
        clean = re.sub(r"[^\w]", "", w.text.lower())
        reason = gemini_cuts.get(w.id)
        is_filler = False
        is_cut = False

        if reason:
            is_filler = reason == "filler"
            is_cut = True
        elif clean in FILLER_WORDS:
            is_filler = True
            is_cut = True
            reason = "filler"
        elif clean and clean == prev_clean and len(clean) > 1:
            is_cut = True
            reason = "repeat"

        prev_clean = clean
        updated.append(
            w.model_copy(
                update={
                    "isFiller": is_filler,
                    "isCut": is_cut,
                    "cutReason": reason,
                }
            )
        )
    return updated
