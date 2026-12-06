import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AutopilotConfig,
  BusinessPersona,
  EngageOpportunity,
  ProductItem,
  ScheduledPost,
  UserSession,
} from "../types";

const SESSION_KEY = "skriva_mobile_session_v1";

function scopedKey(email: string, suffix: string): string {
  // Multi-tenant isolation: every client's local data is strictly namespaced by email.
  const clean = email.trim().toLowerCase().replace(/[^a-z0-9@._-]/g, "_");
  return `skriva_m_${clean}_${suffix}`;
}

export const DEFAULT_PERSONA: BusinessPersona = {
  businessName: "",
  industry: "",
  productsSummary: "",
  targetAudience: "",
  writingStyle: "melayu_santai",
  preferredLanguage: "ms",
  toneSummary: "Mesra, jujur dan mudah difahami",
  approvedClaims: "",
  pricingNotes: "",
  promotionsNotes: "",
  faqNotes: "",
  approvedStories: "",
  topicsToAvoid: "",
  preferredCta: "PM atau balas mesej untuk info lanjut",
  postingFrequencyPerDay: 2,
  brandAssetUris: [],
};

export const DEFAULT_AUTOPILOT: AutopilotConfig = {
  globalActive: false,
  emergencyPaused: false,
  mode: "review",
  autoContent: true,
  autoPost: false,
  autoSchedule: true,
  autoReply: false,
  smartEngagement: true,
  smartDiscover: true,
  quietHoursEnabled: true,
  quietStartHour: 23,
  quietEndHour: 7,
  postsPerDay: 2,
  dailyReplyLimit: 15,
  dailyEngageAssistLimit: 10,
  platformPaused: {
    threads: false,
    facebook: false,
    instagram: false,
    tiktok: false,
  },
};

export async function loadSession(): Promise<UserSession | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserSession) : null;
  } catch {
    return null;
  }
}

export async function saveSession(session: UserSession | null): Promise<void> {
  if (!session) {
    await AsyncStorage.removeItem(SESSION_KEY);
    return;
  }
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function loadTenantData(email: string): Promise<{
  onboarded: boolean;
  persona: BusinessPersona;
  products: ProductItem[];
  autopilot: AutopilotConfig;
  localPosts: ScheduledPost[];
  engageQueue: EngageOpportunity[];
}> {
  const get = async <T,>(suffix: string, fallback: T): Promise<T> => {
    try {
      const raw = await AsyncStorage.getItem(scopedKey(email, suffix));
      return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
    } catch {
      return fallback;
    }
  };
  const getList = async <T,>(suffix: string): Promise<T[]> => {
    try {
      const raw = await AsyncStorage.getItem(scopedKey(email, suffix));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  };

  const onboardedRaw = await AsyncStorage.getItem(scopedKey(email, "onboarded")).catch(() => null);
  const [persona, autopilot, products, localPosts, engageQueue] = await Promise.all([
    get<BusinessPersona>("persona", DEFAULT_PERSONA),
    get<AutopilotConfig>("autopilot", DEFAULT_AUTOPILOT),
    getList<ProductItem>("products"),
    getList<ScheduledPost>("local_posts"),
    getList<EngageOpportunity>("engage_queue"),
  ]);

  return {
    onboarded: onboardedRaw === "1",
    persona,
    products,
    autopilot,
    localPosts,
    engageQueue,
  };
}

export async function saveTenantKey(email: string, suffix: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(scopedKey(email, suffix), JSON.stringify(value));
}

export async function markOnboarded(email: string, done: boolean): Promise<void> {
  await AsyncStorage.setItem(scopedKey(email, "onboarded"), done ? "1" : "0");
}

export async function resetTenantPersona(email: string): Promise<void> {
  await AsyncStorage.removeItem(scopedKey(email, "persona"));
}
