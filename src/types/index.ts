export type PlatformId = "threads" | "facebook" | "instagram" | "tiktok";

export type LanguageCode = "ms" | "en";
export type ThemeMode = "dark" | "light";

export type MainTabId = "home" | "schedule" | "create" | "inbox" | "profile";

export type CapabilitySupport = "auto" | "assisted" | "unsupported";

export interface PlatformCapabilityMatrix {
  id: PlatformId;
  name: string;
  handlePrefix: string;
  oauthSupported: boolean;
  autoPost: CapabilitySupport;
  autoSchedule: CapabilitySupport;
  fetchComments: CapabilitySupport;
  autoReply: CapabilitySupport;
  externalEngage: CapabilitySupport;
  discoverAccounts: CapabilitySupport;
  maxChars: number;
  notesMs: string;
  notesEn: string;
}

export interface ConnectedAccount {
  platform: PlatformId;
  connected: boolean;
  username?: string;
  accountId?: string;
  displayName?: string;
  tokenExpiresAt?: string;
  paused?: boolean;
  lastSyncedAt?: string;
}

export interface UserSession {
  email: string;
  name: string;
  token?: string;
  plan: "trial" | "starter" | "autopilot" | "business";
  credits: number;
  trialEndsAt?: string;
  isDemoOffline?: boolean;
}

export type WritingStylePreset =
  | "melayu_santai"
  | "founder_marhaen"
  | "professional_corporate"
  | "pendidik_pakar"
  | "mesra_pelanggan";

export interface BusinessPersona {
  businessName: string;
  industry: string;
  productsSummary: string;
  targetAudience: string;
  writingStyle: WritingStylePreset;
  preferredLanguage: LanguageCode;
  toneSummary: string;
  approvedClaims: string;
  pricingNotes: string;
  promotionsNotes: string;
  faqNotes: string;
  approvedStories: string;
  topicsToAvoid: string;
  preferredCta: string;
  postingFrequencyPerDay: number;
  brandAssetUris: string[];
}

export interface ProductItem {
  id: string;
  name: string;
  description: string;
  price: string;
  targetAudience: string;
  approvedBenefits: string;
  faq: string;
  purchaseLink: string;
  imageUri?: string;
  createdAt: string;
}

export type PostStatus = "scheduled" | "publishing" | "published" | "draft" | "needs_review" | "failed";

export interface ScheduledPost {
  id: string;
  platform: PlatformId;
  title?: string;
  content: string;
  replies?: string[];
  mediaUri?: string;
  scheduledAt: string;
  status: PostStatus;
  permalink?: string;
  errorMessage?: string;
  source: "server" | "local";
}

export type CommentIntent = "enquiry" | "question" | "complaint" | "compliment" | "needs_human" | "noise";
export type CommentStatus = "unanswered" | "draft_ready" | "replied" | "dismissed" | "needs_human";

export interface InboxComment {
  id: string;
  platform: PlatformId;
  postId: string;
  postExcerpt: string;
  authorHandle: string;
  text: string;
  createdAt: string;
  intent: CommentIntent;
  status: CommentStatus;
  suggestedReply?: string;
  repliedText?: string;
  requiresHumanReview?: boolean;
  reviewReason?: string;
}

export interface EngageOpportunity {
  id: string;
  platform: PlatformId;
  authorHandle: string;
  postUrl: string;
  postContext: string;
  relevanceReason: string;
  suggestedComment: string;
  completed: boolean;
  kind: "discussion" | "account";
}

export type AutomationMode = "auto" | "review" | "assisted";

export interface AutopilotConfig {
  globalActive: boolean;
  emergencyPaused: boolean;
  mode: AutomationMode;
  autoContent: boolean;
  autoPost: boolean;
  autoSchedule: boolean;
  autoReply: boolean;
  smartEngagement: boolean;
  smartDiscover: boolean;
  quietHoursEnabled: boolean;
  quietStartHour: number;
  quietEndHour: number;
  postsPerDay: number;
  dailyReplyLimit: number;
  dailyEngageAssistLimit: number;
  platformPaused: Record<PlatformId, boolean>;
}

export interface DailySummary {
  verifiedFromServer: boolean;
  scheduledToday: number;
  publishedToday: number;
  repliedToday: number;
  preparedForTomorrow: number;
  needsAttentionCount: number;
}

export interface SubscriptionPlanConfig {
  id: "starter" | "autopilot" | "business";
  name: string;
  priceRm: number;
  billingCycle: "month";
  taglineMs: string;
  taglineEn: string;
  monthlyTextAllowance: number;
  connectedPlatformsLimit: number;
  autoReplyIncluded: boolean;
  repurposingIncluded: boolean;
  recommended?: boolean;
  featuresMs: string[];
  featuresEn: string[];
}

export interface RepurposedBundle {
  idea: string;
  threads: { main: string; replies: string[] };
  facebook: string;
  instagram: { caption: string; carouselSlides: string[]; visualConcept: string };
  tiktok: { hook: string; script: string; shotList: string[]; caption: string };
}
