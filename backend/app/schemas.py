from typing import Literal, Optional
from pydantic import BaseModel, Field


class WordItem(BaseModel):
    id: str
    text: str
    originalText: str
    start: float
    end: float
    isFiller: bool = False
    isCut: bool = False
    cutReason: Optional[str] = None  # "filler" | "repeat" | "manual" | None


class SilenceItem(BaseModel):
    id: str
    start: float
    end: float
    isCut: bool = True


class MediaTransform(BaseModel):
    scale: float = 100.0
    width: float = 100.0
    height: float = 100.0
    x: float = 0.0
    y: float = 0.0
    rotate: float = 0.0
    opacity: float = 100.0
    cropTop: float = 0.0
    cropRight: float = 0.0
    cropBottom: float = 0.0
    cropLeft: float = 0.0
    fitMode: Literal["contain", "cover"] = "contain"


class StyleConfig(BaseModel):
    templateId: str = "txt1"
    fontFamily: str = "Poppins"
    fontSize: int = 48
    textColor: str = "#FFFFFF"
    highlightColor: str = "#FACC15"
    bgColor: str = "transparent"
    bgOpacity: float = 0.0
    strokeWidth: int = 2
    strokeColor: str = "#000000"
    shadowBlur: int = 10
    wordsPerLine: int = 3
    xPosition: float = 0.0
    yPosition: int = 68
    textTransform: Literal["uppercase", "lowercase", "none"] = "uppercase"
    aspectRatio: Literal["9:16", "4:5", "1:1", "16:9", "original"] = "9:16"
    canvasBg: str = "#0b0b0d"
    animationSpeed: float = 1.0
    intensity: float = 1.0
    glowIntensity: int = 16
    mediaTransform: Optional[MediaTransform] = None


class ProjectData(BaseModel):
    projectId: str
    title: str = "Untitled Project"
    mediaType: Literal["video", "audio"]
    mediaUrl: str
    duration: float
    language: str
    scriptMode: Literal["original", "romanized", "translated"] = "romanized"
    targetLanguage: Optional[str] = None
    words: list[WordItem] = Field(default_factory=list)
    silences: list[SilenceItem] = Field(default_factory=list)
    styleConfig: StyleConfig = Field(default_factory=StyleConfig)
    createdAt: Optional[str] = None
    updatedAt: Optional[str] = None
    expiresAt: Optional[str] = None


class ProjectUpdatePayload(BaseModel):
    title: Optional[str] = None
    words: Optional[list[WordItem]] = None
    silences: Optional[list[SilenceItem]] = None
    styleConfig: Optional[StyleConfig] = None


class JobStatusResponse(BaseModel):
    projectId: str
    status: Literal["queued", "processing", "ready", "failed"]
    step: str
    progress: int
    error: Optional[str] = None


class ExportVideoRequest(BaseModel):
    words: Optional[list[WordItem]] = None
    silences: Optional[list[SilenceItem]] = None
    styleConfig: Optional[StyleConfig] = None
    applyAutoTrim: bool = True
    aspectRatio: Literal["9:16", "4:5", "1:1", "16:9", "original"] = "9:16"
    canvasBg: str = "#0b0b0d"
    renderMode: Literal["remotion", "fast_ass"] = "remotion"
    resolution: Literal["1080p", "2k", "4k"] = "1080p"
    enhanceColors: bool = True


class ExportResponse(BaseModel):
    exportUrl: str
    filename: str
    durationAfterTrim: float


class ExportStartResponse(BaseModel):
    jobId: str


class ExportStatusResponse(BaseModel):
    jobId: str
    status: Literal["rendering", "compositing", "completed", "cancelled", "failed"]
    currentFrame: int = 0
    totalFrames: int = 0
    percent: int = 0
    renderFps: int = 0
    etaSeconds: int = 0
    width: int = 0
    height: int = 0
    durationSeconds: float = 0.0
    fileSizeBytes: int = 0
    elapsedSeconds: float = 0.0
    downloadUrl: Optional[str] = None
    filename: Optional[str] = None
    error: Optional[str] = None


class BillingCheckoutRequest(BaseModel):
    planId: Literal["feel_it", "week_pass", "editor", "editor_pro", "editor_max", "autotrim_120"]
    purchaseMode: Literal["once", "subscription", "addon"]
    billingCycle: Literal["once", "monthly", "yearly"] = "once"


class BillingVerifyRequest(BaseModel):
    orderRecordId: str
    razorpayOrderId: Optional[str] = None
    razorpaySubscriptionId: Optional[str] = None
    razorpayPaymentId: str
    razorpaySignature: str


class BillingOrderSummary(BaseModel):
    id: str
    planId: str
    purchaseMode: str
    billingCycle: str
    amountInr: int
    status: str
    createdAt: Optional[str] = None


class BillingStatusResponse(BaseModel):
    planId: str
    billingCycle: Optional[str] = None
    subscriptionStatus: str = "inactive"
    currentPeriodEnd: Optional[str] = None
    feelItUsed: bool = False
    minutesUsed: float = 0.0
    minutesLimit: float = 2.0
    autoTrimUsed: float = 0.0
    autoTrimLimit: float = 2.0
    autoTrimBonus: float = 0.0
    redeemedPromos: list[str] = Field(default_factory=list)
    recentOrders: list[BillingOrderSummary] = Field(default_factory=list)


class PromoRedeemRequest(BaseModel):
    code: str


class PromoRedeemResponse(BaseModel):
    ok: bool
    code: str
    bonusMinutes: float = 0.0
    minutesLimit: float = 2.0
    minutesUsed: float = 0.0
    alreadyRedeemed: bool = False
    eligible: bool = True
    message: str


class AdminDailyLimitsUpdate(BaseModel):
    freeDailyProjectsLimit: int = Field(ge=1, le=10000)
    freeDailyMinutesLimit: float = Field(ge=0.5, le=10000.0)
    freeDailyExportsLimit: int = Field(ge=1, le=10000)
    subDailyProjectsLimit: int = Field(ge=1, le=100000)
    subDailyMinutesLimit: float = Field(ge=1.0, le=100000.0)
    subDailyExportsLimit: int = Field(ge=1, le=100000)
    enforceDailyLimits: bool = True


class AdminRateLimitRuleUpdate(BaseModel):
    maxRequests: int = Field(ge=1, le=100000)
    windowSeconds: int = Field(ge=1, le=86400)
    enabled: bool = True


class SupportChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1500)


class SupportChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=800)
    history: list[SupportChatMessage] = Field(default_factory=list, max_length=12)


class SupportChatResponse(BaseModel):
    reply: str
    source: Literal["gemini", "groq", "kb"]
    suggestions: list[str] = Field(default_factory=list)
