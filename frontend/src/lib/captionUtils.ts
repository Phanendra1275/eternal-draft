import {
  CaptionSettingsConfig,
  DEFAULT_CAPTION_SETTINGS,
  SavedStylePreset,
  StyleConfig,
  WordItem,
} from "./types";

export interface CaptionSegment {
  key: string;
  index: number;
  start: number;
  end: number;
  words: WordItem[];
}

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "in", "on", "at", "to", "for", "of", "with", "by", "from", "as",
  "and", "or", "but", "if", "so", "it", "this", "that", "these", "those",
  "i", "you", "he", "she", "we", "they", "me", "my", "your", "our", "their",
  "do", "does", "did", "have", "has", "had", "will", "would", "can", "could",
  // Common Romanized Indian filler / glue words
  "lo", "la", "ki", "ka", "ke", "ko", "na", "ni", "ne", "nu", "ga", "ra",
  "oka", "ani", "ada", "idi", "meeru", "nenu", "meeku", "inka", "daani",
  "ade", "eppudu", "hai", "hain", "ho", "tha", "thi", "the", "mein", "aur",
  "yeh", "woh", "aap", "tum", "bhi", "se", "par", "pe", "toh", "kya", "hi",
]);

/**
 * Group timed words into caption segments.
 * Respects explicit `segmentIndex` assigned by SRT/VTT import, "+ Add line", or
 * "Rebuild from word timings". Otherwise chunks smoothly using `captionSettings`
 * or `styleConfig.wordsPerLine`.
 */
export function buildCaptionSegments(
  words: WordItem[],
  opts?: {
    captionSettings?: CaptionSettingsConfig;
    fallbackWordsPerLine?: number;
    includeCut?: boolean;
  }
): CaptionSegment[] {
  const list = opts?.includeCut ? words : words.filter((w) => !w.isCut);
  if (!list.length) return [];

  const hasExplicitSegments = list.some((w) => typeof w.segmentIndex === "number");
  const groups: WordItem[][] = [];

  if (hasExplicitSegments) {
    let currentKey: number | null = null;
    let bucket: WordItem[] = [];
    for (const w of list) {
      const seg = typeof w.segmentIndex === "number" ? w.segmentIndex : 0;
      if (currentKey === null || seg === currentKey) {
        bucket.push(w);
        currentKey = seg;
      } else {
        if (bucket.length) groups.push(bucket);
        bucket = [w];
        currentKey = seg;
      }
    }
    if (bucket.length) groups.push(bucket);
  } else {
    const cs = opts?.captionSettings;
    const perCap = cs
      ? Math.max(1, Math.min(16, cs.wordsPerCaption || 8))
      : Math.max(1, Math.min(12, opts?.fallbackWordsPerLine || 3));
    const maxCharsTotal = cs
      ? Math.max(10, cs.maxCharsPerLine || 18) * Math.max(1, cs.maxLines || 2)
      : Infinity;

    let bucket: WordItem[] = [];
    let chars = 0;
    for (const w of list) {
      const wLen = w.text.length + (bucket.length ? 1 : 0);
      if (
        bucket.length > 0 &&
        (bucket.length >= perCap || (cs && chars + wLen > maxCharsTotal))
      ) {
        groups.push(bucket);
        bucket = [w];
        chars = w.text.length;
      } else {
        bucket.push(w);
        chars += wLen;
      }
    }
    if (bucket.length) groups.push(bucket);
  }

  return groups.map((g, i) => ({
    key: g[0]?.id ? `seg-${g[0].id}` : `seg-${i}`,
    index: i + 1,
    start: g[0].start,
    end: g[g.length - 1].end,
    words: g,
  }));
}

/**
 * Split a caption segment into explicit visual lines (Line 1, Line 2, Line 3...).
 * Respects manual `word.lineIndex` assignments first; otherwise distributes
 * balanced lines honoring `maxCharsPerLine` and `maxLines`.
 */
export function splitSegmentIntoLines(
  segmentWords: WordItem[],
  opts?: { maxCharsPerLine?: number; maxLines?: number }
): WordItem[][] {
  if (!segmentWords.length) return [];

  const hasManual = segmentWords.some((w) => typeof w.lineIndex === "number");
  if (hasManual) {
    const map = new Map<number, WordItem[]>();
    let maxIdx = 0;
    for (const w of segmentWords) {
      const idx = Math.max(0, Math.min(2, w.lineIndex ?? 0));
      if (idx > maxIdx) maxIdx = idx;
      const arr = map.get(idx) ?? [];
      arr.push(w);
      map.set(idx, arr);
    }
    const rows: WordItem[][] = [];
    for (let i = 0; i <= maxIdx; i++) {
      rows.push(map.get(i) ?? []);
    }
    return rows;
  }

  const maxLines = Math.max(1, Math.min(3, opts?.maxLines ?? 2));
  const maxChars = Math.max(8, opts?.maxCharsPerLine ?? 18);

  if (segmentWords.length <= 1 || maxLines === 1) {
    return [segmentWords];
  }

  // Greedy balanced wrap within maxChars & maxLines
  const rows: WordItem[][] = [];
  let row: WordItem[] = [];
  let len = 0;
  for (const w of segmentWords) {
    const add = w.text.length + (row.length ? 1 : 0);
    if (row.length > 0 && len + add > maxChars && rows.length < maxLines - 1) {
      rows.push(row);
      row = [w];
      len = w.text.length;
    } else {
      row.push(w);
      len += add;
    }
  }
  if (row.length) rows.push(row);

  // If everything stayed on 1 row and there are 3+ words, balance neatly across 2 lines
  if (rows.length === 1 && segmentWords.length >= 3 && maxLines >= 2) {
    const splitAt = Math.ceil(segmentWords.length * 0.6);
    return [segmentWords.slice(0, splitAt), segmentWords.slice(splitAt)];
  }
  return rows;
}

/**
 * Rebuild all words with explicit `segmentIndex` using current `CaptionSettingsConfig`.
 */
export function rebuildWordsFromSettings(
  words: WordItem[],
  settings: CaptionSettingsConfig
): WordItem[] {
  const perCap = Math.max(1, Math.min(16, settings.wordsPerCaption || 8));
  const maxCharsTotal =
    Math.max(8, settings.maxCharsPerLine || 18) * Math.max(1, settings.maxLines || 2);

  let segIdx = 0;
  let countInSeg = 0;
  let charsInSeg = 0;
  const out: WordItem[] = [];

  for (const w of words) {
    const add = w.text.length + (countInSeg > 0 ? 1 : 0);
    if (
      countInSeg > 0 &&
      (countInSeg >= perCap || charsInSeg + add > maxCharsTotal)
    ) {
      segIdx++;
      countInSeg = 0;
      charsInSeg = 0;
    }
    out.push({
      ...w,
      segmentIndex: segIdx,
      lineIndex: undefined,
    });
    countInSeg++;
    charsInSeg += w.text.length + (countInSeg > 1 ? 1 : 0);
  }
  return out;
}

/**
 * Auto-emphasize high-impact words (numbers, currencies, capitalized loanwords,
 * long content words) without overwriting words the user manually toggled if `preserveManual`.
 */
export function autoEmphasizeWords(words: WordItem[]): WordItem[] {
  return words.map((w, idx) => {
    const cleaned = w.text.replace(/^[^\w\u0C00-\u0C7F]+|[^\w\u0C00-\u0C7F]+$/g, "");
    const lower = cleaned.toLowerCase();
    const isNumber = /\d/.test(cleaned);
    const isCapitalized =
      idx > 0 && /^[A-Z][a-zA-Z]{2,}/.test(cleaned) && !STOP_WORDS.has(lower);
    const isStrongWord =
      cleaned.length >= 6 &&
      !STOP_WORDS.has(lower) &&
      (idx % 3 === 0 || cleaned.length >= 8);
    const isAcronym = /^[A-Z]{2,}$/.test(cleaned);
    const emphasized = isNumber || isAcronym || isCapitalized || isStrongWord;
    return { ...w, emphasized };
  });
}

export function removePunctuationFromWords(words: WordItem[]): WordItem[] {
  return words.map((w) => ({
    ...w,
    text: w.text.replace(/[.,!?;:"'()[\]{}…]/g, "").trim() || w.text,
  }));
}

export function closeShortGaps(words: WordItem[], maxGapSec = 0.5): WordItem[] {
  if (words.length < 2) return words;
  const sorted = [...words].sort((a, b) => a.start - b.start);
  return sorted.map((w, i) => {
    const nxt = sorted[i + 1];
    if (!nxt || w.isCut || nxt.isCut) return w;
    const gap = nxt.start - w.end;
    if (gap > 0.005 && gap < maxGapSec) {
      return { ...w, end: Number(nxt.start.toFixed(3)) };
    }
    return w;
  });
}

/**
 * Heuristic detector for "Important Captions" hook lines.
 */
export function generateImportantLineKeys(segments: CaptionSegment[]): string[] {
  if (!segments.length) return [];
  const scored = segments.map((seg, idx) => {
    const txt = seg.words.map((w) => w.text).join(" ");
    let score = 0;
    if (idx === 0 || idx === segments.length - 1) score += 3;
    if (/[?!]/.test(txt)) score += 2.5;
    if (/\d/.test(txt)) score += 2.5;
    if (seg.words.some((w) => w.emphasized)) score += 1.5;
    if (/\b(cool|secret|free|best|new|hack|tip|mistake|feature|viral|pro|stop|wait|how|why)\b/i.test(txt)) {
      score += 3;
    }
    score += Math.min(2, txt.length / 26);
    return { key: seg.key, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const targetCount = Math.max(1, Math.min(6, Math.ceil(segments.length * 0.35)));
  return scored.slice(0, targetCount).map((s) => s.key);
}

function parseTimestamp(raw: string): number {
  const clean = raw.trim().replace(",", ".");
  const parts = clean.split(":").map(Number);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return Number.isFinite(parts[0]) ? parts[0] : 0;
}

/**
 * Parse .srt or .vtt caption files into word-timed WordItem[] preserving segment boundaries.
 */
export function parseSrtOrVtt(content: string): WordItem[] {
  const normalized = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  const body = normalized.replace(/^WEBVTT[^\n]*\n?/i, "").trim();
  const blocks = body.split(/\n{2,}/);
  const words: WordItem[] = [];
  let segIdx = 0;
  let idCounter = 1;

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) continue;
    const arrowLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (arrowLineIdx === -1) continue;
    const timeLine = lines[arrowLineIdx];
    const [rawStart, rawEndPart] = timeLine.split("-->");
    const rawEnd = (rawEndPart || "").trim().split(/\s+/)[0];
    const start = parseTimestamp(rawStart);
    const end = Math.max(start + 0.25, parseTimestamp(rawEnd));

    const textLines = lines.slice(arrowLineIdx + 1);
    const tokens: Array<{ token: string; lineIdx: number }> = [];
    textLines.forEach((tl, li) => {
      const stripped = tl.replace(/<[^>]+>/g, "").trim();
      for (const tok of stripped.split(/\s+/).filter(Boolean)) {
        tokens.push({ token: tok, lineIdx: Math.min(2, li) });
      }
    });
    if (!tokens.length) continue;

    const totalDur = Math.max(0.2, end - start);
    const step = totalDur / tokens.length;
    tokens.forEach((it, idx) => {
      const wStart = Number((start + idx * step).toFixed(3));
      const wEnd = Number((start + (idx + 1) * step).toFixed(3));
      words.push({
        id: `imp-${Date.now().toString(36)}-${idCounter++}`,
        text: it.token,
        originalText: it.token,
        start: wStart,
        end: Math.max(wStart + 0.08, wEnd),
        isFiller: false,
        isCut: false,
        cutReason: null,
        segmentIndex: segIdx,
        lineIndex: textLines.length > 1 ? it.lineIdx : undefined,
      });
    });
    segIdx++;
  }
  return words;
}

export function resolveTemplateForTime(styleConfig: StyleConfig, timeSec: number): string {
  const ranges = styleConfig.templateRanges;
  if (ranges && ranges.length > 0) {
    for (let i = ranges.length - 1; i >= 0; i--) {
      const r = ranges[i];
      if (timeSec >= r.start && timeSec < r.end) {
        return r.templateId;
      }
    }
  }
  return styleConfig.templateId || "st-afterglow";
}

export function formatSmpte(sec: number, fps = 30): string {
  const safe = Math.max(0, sec || 0);
  const totalFrames = Math.floor(safe * fps);
  const frames = totalFrames % fps;
  const totalSec = Math.floor(safe);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
}

export function formatMmSs(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

const PRESETS_KEY = "PRESETS";

export function loadSavedPresets(): SavedStylePreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStylePreset(name: string, style: StyleConfig): SavedStylePreset[] {
  const entry: SavedStylePreset = {
    id: `preset-${Date.now().toString(36)}`,
    name: name.trim() || "My Preset",
    createdAt: Date.now(),
    styleConfig: {
      templateId: style.templateId,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      textColor: style.textColor,
      highlightColor: style.highlightColor,
      bgColor: style.bgColor,
      bgOpacity: style.bgOpacity,
      strokeWidth: style.strokeWidth,
      strokeColor: style.strokeColor,
      shadowBlur: style.shadowBlur,
      xPosition: style.xPosition,
      yPosition: style.yPosition,
      textTransform: style.textTransform,
      animationSpeed: style.animationSpeed,
      animationStyle: style.animationStyle,
      animationPreset: style.animationPreset,
      animationScope: style.animationScope,
      lineAnimationId: style.lineAnimationId,
      wordAnimationId: style.wordAnimationId,
      faceTrackKeyframes: style.faceTrackKeyframes,
      layers: style.layers,
      align: style.align,
      lineHeight: style.lineHeight,
      wordSpacing: style.wordSpacing,
      letterSpacing: style.letterSpacing,
      glowColor: style.glowColor,
      glowOpacity: style.glowOpacity,
      glowSpread: style.glowSpread,
      shadowColor: style.shadowColor,
      shadowLength: style.shadowLength,
      shadowSoftness: style.shadowSoftness,
      shadowOpacity: style.shadowOpacity,
      shineEnabled: style.shineEnabled,
      shineIntensity: style.shineIntensity,
      wordMotion: style.wordMotion,
    },
  };
  const next = [entry, ...loadSavedPresets()].slice(0, 40);
  try {
    window.localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function deleteStylePreset(id: string): SavedStylePreset[] {
  const next = loadSavedPresets().filter((p) => p.id !== id);
  try {
    window.localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export interface StudioExtendedMeta {
  styleExtras: Partial<StyleConfig>;
  wordExtras: Record<
    string,
    { emphasized?: boolean; lineIndex?: number; segmentIndex?: number }
  >;
}

const META_KEY_PREFIX = "eternaldraft:studio-meta:";

export function saveStudioMeta(
  projectId: string,
  style: StyleConfig,
  words: WordItem[]
): void {
  if (typeof window === "undefined") return;
  const wordExtras: StudioExtendedMeta["wordExtras"] = {};
  for (const w of words) {
    if (
      w.emphasized !== undefined ||
      w.lineIndex !== undefined ||
      w.segmentIndex !== undefined
    ) {
      wordExtras[w.id] = {
        ...(w.emphasized !== undefined ? { emphasized: w.emphasized } : {}),
        ...(w.lineIndex !== undefined ? { lineIndex: w.lineIndex } : {}),
        ...(w.segmentIndex !== undefined ? { segmentIndex: w.segmentIndex } : {}),
      };
    }
  }
  const payload: StudioExtendedMeta = {
    styleExtras: {
      templateId: style.templateId,
      layers: style.layers,
      animationStyle: style.animationStyle,
      animationPreset: style.animationPreset,
      animationScope: style.animationScope,
      lineAnimationId: style.lineAnimationId,
      wordAnimationId: style.wordAnimationId,
      faceTrackKeyframes: style.faceTrackKeyframes,
      fontWeight: style.fontWeight,
      bold: style.bold,
      italic: style.italic,
      underline: style.underline,
      align: style.align,
      lineHeight: style.lineHeight,
      wordSpacing: style.wordSpacing,
      letterSpacing: style.letterSpacing,
      glowColor: style.glowColor,
      glowOpacity: style.glowOpacity,
      glowSpread: style.glowSpread,
      shadowColor: style.shadowColor,
      shadowLength: style.shadowLength,
      shadowSoftness: style.shadowSoftness,
      shadowOpacity: style.shadowOpacity,
      shineEnabled: style.shineEnabled,
      shineIntensity: style.shineIntensity,
      wordMotion: style.wordMotion,
      templateRanges: style.templateRanges,
      captionSettings: style.captionSettings ?? DEFAULT_CAPTION_SETTINGS,
      hiddenLineKeys: style.hiddenLineKeys,
      importantLineKeys: style.importantLineKeys,
      sfxClips: style.sfxClips,
      audioEffects: style.audioEffects,
    },
    wordExtras,
  };
  try {
    window.localStorage.setItem(`${META_KEY_PREFIX}${projectId}`, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function loadStudioMeta(projectId: string): StudioExtendedMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${META_KEY_PREFIX}${projectId}`);
    if (!raw) return null;
    return JSON.parse(raw) as StudioExtendedMeta;
  } catch {
    return null;
  }
}
