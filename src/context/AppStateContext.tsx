import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  AutopilotConfig,
  BusinessPersona,
  ConnectedAccount,
  DailySummary,
  EngageOpportunity,
  InboxComment,
  PlatformId,
  ProductItem,
  ScheduledPost,
  UserSession,
} from "../types";
import {
  DEFAULT_AUTOPILOT,
  DEFAULT_PERSONA,
  loadSession,
  loadTenantData,
  markOnboarded,
  resetTenantPersona,
  saveSession,
  saveTenantKey,
} from "../services/storage";
import {
  disconnectSocialAccount,
  fetchConnectedAccounts,
  fetchCurrentUser,
  fetchVerifiedServerActivity,
  syncPersonaToServer,
  toggleThreadsAutopilotPause,
} from "../services/skrivaApi";

interface AppStateValue {
  booting: boolean;
  session: UserSession | null;
  onboarded: boolean;
  accounts: ConnectedAccount[];
  persona: BusinessPersona;
  products: ProductItem[];
  autopilot: AutopilotConfig;
  posts: ScheduledPost[];
  comments: InboxComment[];
  engageQueue: EngageOpportunity[];
  dailySummary: DailySummary;
  syncing: boolean;
  setSessionAndLoad: (session: UserSession) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshLiveStatus: () => Promise<void>;
  updatePersona: (patch: Partial<BusinessPersona>) => Promise<void>;
  resetPersonaData: () => Promise<void>;
  upsertProduct: (item: ProductItem) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  updateAutopilot: (patch: Partial<AutopilotConfig>) => Promise<void>;
  toggleEmergencyPause: () => Promise<void>;
  togglePlatformPause: (platform: PlatformId) => Promise<void>;
  disconnectAccount: (platform: PlatformId) => Promise<void>;
  addPost: (post: ScheduledPost) => Promise<void>;
  updatePost: (id: string, patch: Partial<ScheduledPost>) => Promise<void>;
  setComments: React.Dispatch<React.SetStateAction<InboxComment[]>>;
  addEngageOpportunity: (item: EngageOpportunity) => Promise<void>;
  markEngageCompleted: (id: string) => Promise<void>;
}

const DEFAULT_ACCOUNTS: ConnectedAccount[] = [
  { platform: "threads", connected: false },
  { platform: "facebook", connected: false },
  { platform: "instagram", connected: false },
  { platform: "tiktok", connected: false },
];

const EMPTY_SUMMARY: DailySummary = {
  verifiedFromServer: false,
  scheduledToday: 0,
  publishedToday: 0,
  repliedToday: 0,
  preparedForTomorrow: 0,
  needsAttentionCount: 0,
};

const AppStateContext = createContext<AppStateValue>({} as AppStateValue);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<UserSession | null>(null);
  const [onboarded, setOnboarded] = useState(false);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>(DEFAULT_ACCOUNTS);
  const [persona, setPersona] = useState<BusinessPersona>(DEFAULT_PERSONA);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [autopilot, setAutopilot] = useState<AutopilotConfig>(DEFAULT_AUTOPILOT);
  const [serverPosts, setServerPosts] = useState<ScheduledPost[]>([]);
  const [localPosts, setLocalPosts] = useState<ScheduledPost[]>([]);
  const [comments, setComments] = useState<InboxComment[]>([]);
  const [engageQueue, setEngageQueue] = useState<EngageOpportunity[]>([]);
  const [serverSummary, setServerSummary] = useState<DailySummary>(EMPTY_SUMMARY);
  const [syncing, setSyncing] = useState(false);

  const hydrateForUser = useCallback(async (user: UserSession) => {
    const local = await loadTenantData(user.email);
    setOnboarded(local.onboarded);
    setPersona(local.persona);
    setProducts(local.products);
    setAutopilot(local.autopilot);
    setLocalPosts(local.localPosts);
    setEngageQueue(local.engageQueue);

    if (!user.isDemoOffline) {
      setSyncing(true);
      try {
        const [freshUser, accs, activity] = await Promise.all([
          fetchCurrentUser(user.email, user.token).catch(() => ({} as Partial<UserSession>)),
          fetchConnectedAccounts(user.email, user.token).catch(() => DEFAULT_ACCOUNTS),
          fetchVerifiedServerActivity(user.email, user.token).catch(() => ({
            posts: [],
            summary: EMPTY_SUMMARY,
          })),
        ]);
        if (freshUser && typeof freshUser.credits === "number") {
          const merged = { ...user, ...freshUser };
          setSession(merged);
          await saveSession(merged);
        }
        setAccounts(accs);
        setServerPosts(activity.posts);
        setServerSummary(activity.summary);
      } finally {
        setSyncing(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSession()
      .then(async (saved) => {
        if (saved) {
          setSession(saved);
          await hydrateForUser(saved);
        }
      })
      .finally(() => setBooting(false));
  }, [hydrateForUser]);

  const setSessionAndLoad = async (nextSession: UserSession) => {
    setSession(nextSession);
    await saveSession(nextSession);
    await hydrateForUser(nextSession);
  };

  const completeOnboarding = async () => {
    if (!session) return;
    setOnboarded(true);
    await markOnboarded(session.email, true);
    await syncPersonaToServer(session.email, persona, session.token);
  };

  const signOut = async () => {
    await saveSession(null);
    setSession(null);
    setOnboarded(false);
    setAccounts(DEFAULT_ACCOUNTS);
    setServerPosts([]);
    setLocalPosts([]);
    setComments([]);
    setServerSummary(EMPTY_SUMMARY);
  };

  const refreshLiveStatus = async () => {
    if (!session) return;
    await hydrateForUser(session);
  };

  const updatePersona = async (patch: Partial<BusinessPersona>) => {
    const next = { ...persona, ...patch };
    setPersona(next);
    if (session) {
      await saveTenantKey(session.email, "persona", next);
      syncPersonaToServer(session.email, next, session.token).catch(() => {});
    }
  };

  const resetPersonaData = async () => {
    setPersona(DEFAULT_PERSONA);
    if (session) {
      await resetTenantPersona(session.email);
    }
  };

  const upsertProduct = async (item: ProductItem) => {
    const exists = products.some((p) => p.id === item.id);
    const next = exists ? products.map((p) => (p.id === item.id ? item : p)) : [item, ...products];
    setProducts(next);
    if (session) await saveTenantKey(session.email, "products", next);
  };

  const deleteProduct = async (id: string) => {
    const next = products.filter((p) => p.id !== id);
    setProducts(next);
    if (session) await saveTenantKey(session.email, "products", next);
  };

  const updateAutopilot = async (patch: Partial<AutopilotConfig>) => {
    const next = { ...autopilot, ...patch };
    setAutopilot(next);
    if (session) {
      await saveTenantKey(session.email, "autopilot", next);
      if (typeof patch.globalActive === "boolean" || typeof patch.emergencyPaused === "boolean") {
        await toggleThreadsAutopilotPause(
          session.email,
          next.emergencyPaused || !next.globalActive,
          session.token
        );
      }
    }
  };

  const toggleEmergencyPause = async () => {
    const nextPaused = !autopilot.emergencyPaused;
    await updateAutopilot({
      emergencyPaused: nextPaused,
      globalActive: nextPaused ? false : autopilot.globalActive,
    });
  };

  const togglePlatformPause = async (platform: PlatformId) => {
    const nextMap = { ...autopilot.platformPaused, [platform]: !autopilot.platformPaused[platform] };
    await updateAutopilot({ platformPaused: nextMap });
    if (platform === "threads" && session) {
      await toggleThreadsAutopilotPause(session.email, nextMap.threads, session.token);
    }
  };

  const disconnectAccount = async (platform: PlatformId) => {
    if (session && !session.isDemoOffline) {
      await disconnectSocialAccount(platform, session.email, session.token).catch(() => {});
    }
    setAccounts((prev) =>
      prev.map((a) => (a.platform === platform ? { platform, connected: false } : a))
    );
  };

  const addPost = async (post: ScheduledPost) => {
    const next = [post, ...localPosts];
    setLocalPosts(next);
    if (session) await saveTenantKey(session.email, "local_posts", next);
  };

  const updatePost = async (id: string, patch: Partial<ScheduledPost>) => {
    const next = localPosts.map((p) => (p.id === id ? { ...p, ...patch } : p));
    setLocalPosts(next);
    if (session) await saveTenantKey(session.email, "local_posts", next);
  };

  const addEngageOpportunity = async (item: EngageOpportunity) => {
    const next = [item, ...engageQueue];
    setEngageQueue(next);
    if (session) await saveTenantKey(session.email, "engage_queue", next);
  };

  const markEngageCompleted = async (id: string) => {
    const next = engageQueue.map((item) => (item.id === id ? { ...item, completed: true } : item));
    setEngageQueue(next);
    if (session) await saveTenantKey(session.email, "engage_queue", next);
  };

  const posts = useMemo(() => {
    const seen = new Set(serverPosts.map((p) => p.id));
    return [...serverPosts, ...localPosts.filter((p) => !seen.has(p.id))].sort((a, b) =>
      b.scheduledAt.localeCompare(a.scheduledAt)
    );
  }, [serverPosts, localPosts]);

  // Honest, verified daily counts — never fabricate fake metrics!
  const dailySummary = useMemo<DailySummary>(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const tomorrowKey = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
    const scheduledToday = posts.filter(
      (p) => p.status === "scheduled" && p.scheduledAt.slice(0, 10) === todayKey
    ).length;
    const publishedToday = posts.filter(
      (p) => p.status === "published" && p.scheduledAt.slice(0, 10) === todayKey
    ).length;
    const preparedForTomorrow = posts.filter(
      (p) => p.status === "scheduled" && p.scheduledAt.slice(0, 10) === tomorrowKey
    ).length;
    const repliedToday = comments.filter((c) => c.status === "replied").length;
    const needsAttentionCount =
      posts.filter((p) => p.status === "needs_review" || p.status === "failed").length +
      comments.filter((c) => c.status === "needs_human" || c.status === "unanswered").length;

    return {
      verifiedFromServer: serverSummary.verifiedFromServer,
      scheduledToday,
      publishedToday,
      repliedToday,
      preparedForTomorrow,
      needsAttentionCount,
    };
  }, [posts, comments, serverSummary.verifiedFromServer]);

  const value = useMemo<AppStateValue>(
    () => ({
      booting,
      session,
      onboarded,
      accounts,
      persona,
      products,
      autopilot,
      posts,
      comments,
      engageQueue,
      dailySummary,
      syncing,
      setSessionAndLoad,
      completeOnboarding,
      signOut,
      refreshLiveStatus,
      updatePersona,
      resetPersonaData,
      upsertProduct,
      deleteProduct,
      updateAutopilot,
      toggleEmergencyPause,
      togglePlatformPause,
      disconnectAccount,
      addPost,
      updatePost,
      setComments,
      addEngageOpportunity,
      markEngageCompleted,
    }),
    [
      booting,
      session,
      onboarded,
      accounts,
      persona,
      products,
      autopilot,
      posts,
      comments,
      engageQueue,
      dailySummary,
      syncing,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  return useContext(AppStateContext);
}
