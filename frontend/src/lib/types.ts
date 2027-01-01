export interface WordItem {
  id: string;
  text: string;
  originalText: string;
  start: number;
  end: number;
  isFiller: boolean;
  isCut: boolean;
  cutReason: "filler" | "repeat" | "manual" | string | null;
  emphasized?: boolean;
  lineIndex?: number;
  segmentIndex?: number;
}

export interface SilenceItem {
  id: string;
  start: number;
  end: number;
  isCut: boolean;
}

export type AspectRatio = "9:16" | "4:5" | "1:1" | "16:9" | "original";
export type ExportResolution = "1080p" | "2k" | "4k";
export type ScriptMode = "original" | "romanized" | "translated";
export type CaptionLayerKey = "all" | "line1" | "line2" | "line3";
export type LineLayerKey = "line1" | "line2" | "line3";
export type AnimationStyleMode = "smooth" | "impact";
export type TextAlignMode = "left" | "center" | "right";

export interface LayerStyleOverride {
  fontFamily?: string;
  fontWeight?: number;
  fontSize?: number;
  textColor?: string;
  highlightColor?: string;
  bgColor?: string;
  bgOpacity?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  uppercase?: boolean;
  align?: TextAlignMode;
  lineHeight?: number;
  wordSpacing?: number;
  letterSpacing?: number;
  glowColor?: string;
  glowOpacity?: number;
  glowSpread?: number;
  shadowColor?: string;
  shadowLength?: number;
  shadowSoftness?: number;
  shadowOpacity?: number;
  shineEnabled?: boolean;
  shineIntensity?: number;
}

export interface TemplateRangeItem {
  id: string;
  templateId: string;
  start: number;
  end: number;
}

export interface CaptionSettingsConfig {
  wordsPerCaption: number;
  maxCharsPerLine: number;
  maxLines: number;
  autoEmphasize: boolean;
  closeGaps: boolean;
}

export const DEFAULT_CAPTION_SETTINGS: CaptionSettingsConfig = {
  wordsPerCaption: 8,
  maxCharsPerLine: 18,
  maxLines: 2,
  autoEmphasize: true,
  closeGaps: true,
};

export interface SfxClipItem {
  id: string;
  track: 1 | 2;
  soundId: string;
  name: string;
  category: string;
  start: number;
  duration: number;
  volume: number;
  color: string;
  isCustom?: boolean;
}

export interface FaceTrackKeyframe {
  time: number;
  xNorm: number; // 0..1 normalized horizontal speaker center
}

export interface AudioEffectsConfig {
  faceLock?: boolean;
  audioClean?: boolean;
  denoise?: boolean;
  dereverb?: boolean;
  enhanceSpeech?: boolean;
  deesser?: boolean;
  dehum?: boolean;
  loudness?: boolean;
}

export interface SavedStylePreset {
  id: string;
  name: string;
  createdAt: number;
  styleConfig: Partial<StyleConfig>;
}

export interface MediaTransform {
  scale: number;
  width: number;
  height: number;
  x: number;
  y: number;
  rotate: number;
  opacity: number;
  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
  fitMode?: "contain" | "cover";
}

export const DEFAULT_MEDIA_TRANSFORM: MediaTransform = {
  scale: 100,
  width: 100,
  height: 100,
  x: 0,
  y: 0,
  rotate: 0,
  opacity: 100,
  cropTop: 0,
  cropRight: 0,
  cropBottom: 0,
  cropLeft: 0,
  fitMode: "contain",
};

export interface StyleConfig {
  templateId: string;
  fontFamily: string;
  fontSize: number;
  textColor: string;
  highlightColor: string;
  bgColor: string;
  bgOpacity: number;
  strokeWidth: number;
  strokeColor: string;
  shadowBlur: number;
  wordsPerLine: number;
  xPosition?: number;
  yPosition: number;
  textTransform: "uppercase" | "lowercase" | "none";
  aspectRatio: AspectRatio;
  canvasBg: string;
  animationSpeed?: number;
  intensity?: number;
  glowIntensity?: number;
  mediaTransform?: MediaTransform;
  // Phase 1 Pro Studio extensions (all optional for full backward compatibility)
  layers?: Partial<Record<LineLayerKey, LayerStyleOverride>>;
  animationStyle?: AnimationStyleMode;
  animationPreset?: string;
  animationScope?: "line" | "word";
  lineAnimationId?: string;
  wordAnimationId?: string;
  closeGap?: boolean;
  fxMode?: "light" | "premium";
  faceTrackKeyframes?: FaceTrackKeyframe[];
  fontWeight?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: TextAlignMode;
  lineHeight?: number;
  wordSpacing?: number;
  letterSpacing?: number;
  glowColor?: string;
  glowOpacity?: number;
  glowSpread?: number;
  shadowColor?: string;
  shadowLength?: number;
  shadowSoftness?: number;
  shadowOpacity?: number;
  shineEnabled?: boolean;
  shineIntensity?: number;
  wordMotion?: number;
  templateRanges?: TemplateRangeItem[];
  captionSettings?: CaptionSettingsConfig;
  hiddenLineKeys?: string[];
  importantLineKeys?: string[];
  sfxClips?: SfxClipItem[];
  audioEffects?: AudioEffectsConfig;
}

export interface ProjectData {
  projectId: string;
  title: string;
  mediaType: "video" | "audio";
  mediaUrl: string;
  duration: number;
  language: string;
  scriptMode: ScriptMode;
  targetLanguage?: string | null;
  words: WordItem[];
  silences: SilenceItem[];
  styleConfig: StyleConfig;
  createdAt?: string | null;
  updatedAt?: string | null;
  expiresAt?: string | null;
}

export interface JobStatusResponse {
  projectId: string;
  status: "queued" | "processing" | "ready" | "failed";
  step: string;
  progress: number;
  error?: string | null;
}

export interface ProjectSummary {
  projectId: string;
  title: string;
  mediaType: "video" | "audio";
  duration: number;
  language: string;
  scriptMode: ScriptMode;
  status: string;
  step: string;
  progress: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  expiresAt?: string | null;
  retentionDays?: number;
  thumbnailUrl?: string | null;
  aspectRatio?: AspectRatio;
}

export interface ExportResponse {
  exportUrl: string;
  filename: string;
  durationAfterTrim: number;
}

export interface ExportStartResponse {
  jobId: string;
}

export interface ExportStatusResponse {
  jobId: string;
  status: "rendering" | "compositing" | "completed" | "cancelled" | "failed";
  currentFrame: number;
  totalFrames: number;
  percent: number;
  renderFps: number;
  etaSeconds: number;
  width: number;
  height: number;
  durationSeconds: number;
  fileSizeBytes: number;
  elapsedSeconds: number;
  downloadUrl?: string | null;
  filename?: string | null;
  error?: string | null;
}

export type PlanId =
  | "free"
  | "feel_it"
  | "week_pass"
  | "editor"
  | "editor_pro"
  | "editor_max"
  | "autotrim_120";

export type BillingCycle = "once" | "monthly" | "yearly";
export type PurchaseMode = "once" | "subscription" | "addon";

export interface BillingPlanSpec {
  id: PlanId;
  name: string;
  tagline: string;
  description: string;
  monthlyInr: number;
  yearlyInr: number;
  onceInr: number | null;
  captionMinutes: number;
  autoTrimMinutes: number;
  devices: number;
  maxResolution: string;
  customFonts: number;
  supportsSubscription: boolean;
  supportsOnce: boolean;
  isAddon: boolean;
  features: string[];
  subscriptionMonthlyReady: boolean;
  subscriptionYearlyReady: boolean;
}

export interface BillingCatalogResponse {
  currency: string;
  razorpayConfigured: boolean;
  keyId: string | null;
  plans: BillingPlanSpec[];
}

export interface BillingOrderSummary {
  id: string;
  planId: string;
  purchaseMode: string;
  billingCycle: string;
  amountInr: number;
  status: string;
  createdAt?: string | null;
}

export interface BillingStatusResponse {
  planId: PlanId | string;
  billingCycle: string | null;
  subscriptionStatus: "inactive" | "active" | "cancelled" | "past_due" | string;
  currentPeriodEnd: string | null;
  feelItUsed: boolean;
  minutesUsed: number;
  minutesLimit: number;
  autoTrimUsed: number;
  autoTrimLimit: number;
  autoTrimBonus: number;
  redeemedPromos?: string[];
  recentOrders: BillingOrderSummary[];
}

export interface PromoRedeemResponse {
  ok: boolean;
  code: string;
  bonusMinutes: number;
  minutesLimit: number;
  minutesUsed: number;
  alreadyRedeemed: boolean;
  eligible: boolean;
  message: string;
}

export interface BillingCheckoutResponse {
  mode: "order" | "subscription";
  keyId: string;
  orderRecordId: string;
  razorpayOrderId?: string;
  razorpaySubscriptionId?: string;
  amountPaise: number;
  currency: string;
  planName: string;
  description: string;
  prefillEmail: string;
}

export interface AdminAccessResponse {
  isAdmin: boolean;
  configured: boolean;
}

export interface AdminDailyPoint {
  date: string;
  freeUsers: number;
  subscriptionUsers: number;
  freeProjects: number;
  subscriptionProjects: number;
  freeMinutes: number;
  subscriptionMinutes: number;
  freeExports: number;
  subscriptionExports: number;
  totalProjects: number;
  totalMinutes: number;
}

export interface AdminDailyLimits {
  freeDailyProjectsLimit: number;
  freeDailyMinutesLimit: number;
  freeDailyExportsLimit: number;
  subDailyProjectsLimit: number;
  subDailyMinutesLimit: number;
  subDailyExportsLimit: number;
  enforceDailyLimits: boolean;
  updatedAt?: string | null;
  updatedBy?: string | null;
  todayUsage: {
    freeProjects: number;
    freeMinutes: number;
    freeExports: number;
    freeUsersAtCap: number;
    subscriptionProjects: number;
    subscriptionMinutes: number;
    subscriptionExports: number;
    subscriptionUsersAtCap: number;
  };
}

export interface AdminDailyLimitsPayload {
  freeDailyProjectsLimit: number;
  freeDailyMinutesLimit: number;
  freeDailyExportsLimit: number;
  subDailyProjectsLimit: number;
  subDailyMinutesLimit: number;
  subDailyExportsLimit: number;
  enforceDailyLimits: boolean;
}

export interface AdminRateLimitRule {
  ruleKey: string;
  label: string;
  description: string;
  maxRequests: number;
  windowSeconds: number;
  enabled: boolean;
  blockedCount: number;
  activeClients: number;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export interface AdminRevenuePoint {
  date?: string;
  weekStart?: string;
  month?: string;
  label: string;
  totalInr: number;
  subscriptionInr: number;
  oneTimeInr: number;
  orders: number;
}

export interface AdminRevenueData {
  currency: string;
  summary: {
    todayInr: number;
    weekInr: number;
    monthInr: number;
    allTimeInr: number;
    paidOrders: number;
    pendingOrders: number;
    failedOrders: number;
    avgOrderValueInr: number;
    estimatedMrrInr: number;
    activeSubscriptions: number;
  };
  daily: AdminRevenuePoint[];
  weekly: AdminRevenuePoint[];
  monthly: AdminRevenuePoint[];
  byPlan: Array<{
    planId: string;
    planName: string;
    orders: number;
    revenueInr: number;
  }>;
  recentOrders: Array<{
    id: string;
    planId: string;
    planName: string;
    purchaseMode: string;
    billingCycle: string;
    amountInr: number;
    status: string;
    createdAt?: string | null;
  }>;
}

export interface AdminSystemHealth {
  status: "healthy" | "degraded" | "down";
  uptimeSeconds: number;
  startedAt: string;
  pythonVersion: string;
  platform: string;
  cpuCores: number;
  memory: { usedMb: number; totalMb: number; percent: number };
  disk: { usedGb: number; totalGb: number; freeGb: number; percent: number };
  storage: {
    uploads: { files: number; sizeMb: number };
    exports: { files: number; sizeMb: number };
    temp: { files: number; sizeMb: number };
  };
  ffmpegAvailable: boolean;
  remotionState: string;
  projectRetentionDays: number;
  services: {
    supabaseAuth: boolean;
    razorpay: boolean;
    razorpayWebhook: boolean;
    gemini: boolean;
    groq: boolean;
    openai: boolean;
    adminConfigured: boolean;
  };
}

export interface AdminDatabaseHealth {
  status: "healthy" | "degraded" | "down";
  connected: boolean;
  dialect: string;
  pingMs: number;
  sizeMb: number | null;
  ephemeralWarning: boolean;
  expiredProjectsPendingPurge: number;
  tables: Record<string, number>;
  error?: string | null;
}

export interface AdminOverviewResponse {
  generatedAt: string;
  rangeDays: number;
  users: {
    total: number;
    free: number;
    subscription: number;
    oneTimePaid: number;
    activeToday: number;
    activeLast7d: number;
    planBreakdown: Record<string, number>;
  };
  dailyAnalytics: AdminDailyPoint[];
  dailyLimits: AdminDailyLimits;
  rateLimitRules: AdminRateLimitRule[];
  revenue: AdminRevenueData;
  systemHealth: AdminSystemHealth;
  databaseHealth: AdminDatabaseHealth;
}

export interface SupportChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface SupportChatResponse {
  reply: string;
  source: "gemini" | "groq" | "kb";
  suggestions: string[];
}
