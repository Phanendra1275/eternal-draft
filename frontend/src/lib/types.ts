export interface WordItem {
  id: string;
  text: string;
  originalText: string;
  start: number;
  end: number;
  isFiller: boolean;
  isCut: boolean;
  cutReason: "filler" | "repeat" | "manual" | string | null;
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
