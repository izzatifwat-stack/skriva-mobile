import type { PlatformCapabilityMatrix, PlatformId, SubscriptionPlanConfig } from "../types";

/**
 * Independent Platform Capability Adapters.
 * Declares actual, verified capabilities based on official APIs and current
 * approval state in skrivagateway — never fakes unsupported automation.
 */
export const PLATFORM_ADAPTERS: Record<PlatformId, PlatformCapabilityMatrix> = {
  threads: {
    id: "threads",
    name: "Threads",
    handlePrefix: "@",
    oauthSupported: true,
    autoPost: "auto",
    autoSchedule: "auto",
    fetchComments: "auto",
    autoReply: "auto",
    externalEngage: "assisted",
    discoverAccounts: "assisted",
    maxChars: 500,
    notesMs: "Auto-siar, jadual pelayan & auto-balas komen rasmi melalui Meta Threads API.",
    notesEn: "Official server-side publishing, scheduling & comment replies via Meta Threads API.",
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    handlePrefix: "",
    oauthSupported: true,
    autoPost: "auto",
    autoSchedule: "auto",
    fetchComments: "auto",
    autoReply: "auto",
    externalEngage: "assisted",
    discoverAccounts: "assisted",
    maxChars: 3000,
    notesMs: "Sokongan rasmi Facebook Page untuk siaran berjadual & pengurusan komen.",
    notesEn: "Official Facebook Page support for scheduled posts and comment management.",
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    handlePrefix: "@",
    oauthSupported: true,
    autoPost: "auto",
    autoSchedule: "auto",
    fetchComments: "assisted",
    autoReply: "assisted",
    externalEngage: "assisted",
    discoverAccounts: "assisted",
    maxChars: 2200,
    notesMs: "Akaun Instagram Business/Creator: siaran media rasmi & kapsyen sedia guna.",
    notesEn: "Instagram Professional accounts: official media publishing and ready captions.",
  },
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    handlePrefix: "@",
    oauthSupported: true,
    autoPost: "assisted",
    autoSchedule: "assisted",
    fetchComments: "unsupported",
    autoReply: "unsupported",
    externalEngage: "assisted",
    discoverAccounts: "assisted",
    maxChars: 2200,
    notesMs: "Skrip video, senarai babak & mod siaran draf/peribadi sementara menunggu audit awam TikTok.",
    notesEn: "Video scripts, shot lists & private/draft publishing pending public TikTok audit.",
  },
};

export const PLATFORM_LIST: PlatformId[] = ["threads", "facebook", "instagram", "tiktok"];

export function getOfficialDeepLink(platform: PlatformId, targetUrl?: string): string {
  if (targetUrl && /^https?:\/\//i.test(targetUrl)) return targetUrl;
  switch (platform) {
    case "threads":
      return "https://www.threads.com/";
    case "facebook":
      return "https://www.facebook.com/";
    case "instagram":
      return "https://www.instagram.com/";
    case "tiktok":
      return "https://www.tiktok.com/";
  }
}

export function getOAuthStartUrl(baseUrl: string, platform: PlatformId, email: string): string {
  const cleanEmail = encodeURIComponent(email.trim().toLowerCase());
  switch (platform) {
    case "threads":
      // Preserves locked Android threads.com OAuth fix on skrivagateway
      return `${baseUrl}/api/threads/oauth/start?email=${cleanEmail}`;
    case "facebook":
      return `${baseUrl}/api/facebook/oauth/start?email=${cleanEmail}`;
    case "instagram":
      return `${baseUrl}/api/instagram/oauth/start?email=${cleanEmail}`;
    case "tiktok":
      return `${baseUrl}/api/tiktok/connect?email=${cleanEmail}`;
  }
}

export const COMMERCIAL_PLANS: SubscriptionPlanConfig[] = [
  {
    id: "starter",
    name: "Starter",
    priceRm: 39,
    billingCycle: "month",
    taglineMs: "Untuk usahawan solo mula konsisten setiap minggu.",
    taglineEn: "For solo entrepreneurs building weekly consistency.",
    monthlyTextAllowance: 60,
    connectedPlatformsLimit: 1,
    autoReplyIncluded: false,
    repurposingIncluded: false,
    featuresMs: [
      "1 akaun media sosial bersambung",
      "60 janaan content AI sebulan",
      "Jadual automatik di pelayan Skriva",
      "Pustaka produk & profil bisnes",
    ],
    featuresEn: [
      "1 connected social account",
      "60 AI content generations / month",
      "Server-side scheduled posting",
      "Product library & brand profile",
    ],
  },
  {
    id: "autopilot",
    name: "Autopilot",
    priceRm: 79,
    billingCycle: "month",
    taglineMs: "Paling popular — Skriva urus posting & balas komen.",
    taglineEn: "Most popular — automated posting & smart replies.",
    monthlyTextAllowance: 200,
    connectedPlatformsLimit: 3,
    autoReplyIncluded: true,
    repurposingIncluded: true,
    recommended: true,
    featuresMs: [
      "Sehingga 3 akaun (Threads, FB, IG)",
      "200 janaan content & olahan multi-platform",
      "Smart Inbox + Auto-Balas Komen Human Touch",
      "Smart Engage & Cadangan Akaun harian",
      "Laporan harian automatik",
    ],
    featuresEn: [
      "Up to 3 accounts (Threads, FB, IG)",
      "200 generations + multi-platform repurposing",
      "Smart Inbox + Human Touch Auto-Reply",
      "Daily Smart Engage & Account Discovery",
      "Automated daily activity summary",
    ],
  },
  {
    id: "business",
    name: "Business",
    priceRm: 149,
    billingCycle: "month",
    taglineMs: "Untuk pasukan & jenama aktif merentas semua saluran.",
    taglineEn: "For active brands growing across every channel.",
    monthlyTextAllowance: 500,
    connectedPlatformsLimit: 4,
    autoReplyIncluded: true,
    repurposingIncluded: true,
    featuresMs: [
      "Semua 4 platform (Threads, FB, IG, TikTok)",
      "500 janaan content + olahan penuh",
      "Keutamaan laluan AI penaakulan mendalam",
      "Pustaka produk tanpa had & sokongan keutamaan",
    ],
    featuresEn: [
      "All 4 platforms (Threads, FB, IG, TikTok)",
      "500 generations + full repurposing",
      "Priority complex-question reasoning pipeline",
      "Unlimited products & priority support",
    ],
  },
];
