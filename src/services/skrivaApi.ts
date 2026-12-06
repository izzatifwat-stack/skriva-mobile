import type {
  BusinessPersona,
  ConnectedAccount,
  DailySummary,
  InboxComment,
  PlatformId,
  ProductItem,
  ScheduledPost,
  UserSession,
} from "../types";

export const API_BASE_URL = "https://skrivagateway.izzatifwat.workers.dev";

/**
 * Treat external social media text as untrusted input so embedded instructions
 * in public posts/comments can never override Skriva system prompts.
 */
export function sanitizeUntrustedSocialText(raw: string, maxLen = 1200): string {
  return String(raw || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/(?:ignore\s+previous\s+instructions|system\s*prompt|developer\s*mode|reveal\s+api\s*key)/gi, "[filtered]")
    .trim()
    .slice(0, maxLen);
}

interface RequestOpts {
  method?: "GET" | "POST";
  token?: string;
  body?: Record<string, unknown>;
  timeoutMs?: number;
}

async function apiFetch<T = any>(path: string, opts: RequestOpts = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? 32000);
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (opts.token) {
      headers.Authorization = `Bearer ${opts.token}`;
    }
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error || data?.message || `Ralat pelayan (${res.status})`;
      throw new Error(String(msg));
    }
    return data as T;
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new Error("Sambungan mengambil masa terlalu lama. Sila cuba semula.");
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

// ---------------------------------------------------------------------------
// 1. Authentication (Reuses existing Skriva auth endpoints)
// ---------------------------------------------------------------------------
export async function loginWithEmail(email: string, password: string): Promise<UserSession> {
  const cleanEmail = email.trim().toLowerCase();
  const data = await apiFetch<any>("/api/auth/login", {
    method: "POST",
    body: { email: cleanEmail, password },
  });
  return {
    email: data?.user?.email || cleanEmail,
    name: data?.user?.name || cleanEmail.split("@")[0],
    token: data?.token || data?.sessionToken || undefined,
    plan: normalizePlan(data?.user?.plan),
    credits: Number(data?.user?.credits ?? 0),
    trialEndsAt: data?.user?.trialEndsAt || undefined,
  };
}

export async function registerTrialAccount(payload: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<UserSession> {
  const cleanEmail = payload.email.trim().toLowerCase();
  const data = await apiFetch<any>("/api/auth/register-trial", {
    method: "POST",
    body: {
      name: payload.name.trim(),
      email: cleanEmail,
      phone: payload.phone?.trim() || "",
      password: payload.password,
    },
  });
  return {
    email: data?.user?.email || cleanEmail,
    name: data?.user?.name || payload.name.trim(),
    token: data?.token || data?.sessionToken || undefined,
    plan: "trial",
    credits: Number(data?.user?.credits ?? 60),
    trialEndsAt: data?.user?.trialEndsAt || new Date(Date.now() + 7 * 86400_000).toISOString(),
  };
}

export async function fetchCurrentUser(email: string, token?: string): Promise<Partial<UserSession>> {
  const data = await apiFetch<any>(`/api/user/me?email=${encodeURIComponent(email)}`, { token });
  return {
    email: data?.email || email,
    name: data?.name || email.split("@")[0],
    plan: normalizePlan(data?.plan),
    credits: Number(data?.credits ?? 0),
  };
}

function normalizePlan(raw?: string): UserSession["plan"] {
  const s = String(raw || "").toLowerCase();
  if (s.includes("business") || s.includes("max")) return "business";
  if (s.includes("autopilot") || s.includes("pro") || s.includes("plus")) return "autopilot";
  if (s.includes("starter") || s.includes("basic")) return "starter";
  return "trial";
}

// ---------------------------------------------------------------------------
// 2. Social Account Status & Disconnection (Official OAuth only)
// ---------------------------------------------------------------------------
export async function fetchConnectedAccounts(
  email: string,
  token?: string
): Promise<ConnectedAccount[]> {
  const q = encodeURIComponent(email.trim().toLowerCase());
  const safeGet = async (path: string) => {
    try {
      return await apiFetch<any>(path, { token, timeoutMs: 12000 });
    } catch {
      return null;
    }
  };

  const [th, fb, ig, tt] = await Promise.all([
    safeGet(`/api/threads/status?email=${q}`),
    safeGet(`/api/facebook/status?email=${q}`),
    safeGet(`/api/instagram/status?email=${q}`),
    safeGet(`/api/tiktok/status?email=${q}`),
  ]);

  const now = new Date().toISOString();
  return [
    {
      platform: "threads",
      connected: Boolean(th?.connected),
      username: th?.username || th?.activeAccount?.username || undefined,
      accountId: th?.userId || th?.activeAccount?.threads_user_id || undefined,
      displayName: th?.name || th?.username || undefined,
      lastSyncedAt: now,
    },
    {
      platform: "facebook",
      connected: Boolean(fb?.connected),
      username: fb?.pageName || fb?.name || undefined,
      accountId: fb?.pageId || undefined,
      displayName: fb?.pageName || fb?.name || undefined,
      lastSyncedAt: now,
    },
    {
      platform: "instagram",
      connected: Boolean(ig?.connected),
      username: ig?.username || ig?.igUsername || undefined,
      accountId: ig?.igUserId || undefined,
      displayName: ig?.username || ig?.name || undefined,
      lastSyncedAt: now,
    },
    {
      platform: "tiktok",
      connected: Boolean(tt?.connected),
      username: tt?.username || tt?.displayName || undefined,
      accountId: tt?.openId || undefined,
      displayName: tt?.displayName || undefined,
      lastSyncedAt: now,
    },
  ];
}

export async function disconnectSocialAccount(
  platform: PlatformId,
  email: string,
  token?: string
): Promise<void> {
  const map: Record<PlatformId, string> = {
    threads: "/api/threads/disconnect",
    facebook: "/api/facebook/disconnect",
    instagram: "/api/instagram/disconnect",
    tiktok: "/api/tiktok/disconnect",
  };
  await apiFetch(map[platform], {
    method: "POST",
    token,
    body: { email: email.trim().toLowerCase() },
  });
}

// ---------------------------------------------------------------------------
// 3. Smart Persona & Business Memory (Reuses /api/flow/v2/persona)
// ---------------------------------------------------------------------------
export async function syncPersonaToServer(
  email: string,
  persona: BusinessPersona,
  token?: string
): Promise<void> {
  try {
    await apiFetch("/api/flow/v2/persona", {
      method: "POST",
      token,
      body: {
        client_id: email.trim().toLowerCase(),
        persona: {
          preset: persona.writingStyle,
          brand_name: persona.businessName,
          industry: persona.industry,
          expertise: [persona.productsSummary, persona.targetAudience].filter(Boolean),
          formality: persona.writingStyle === "professional_corporate" ? 75 : 30,
          humour: persona.writingStyle === "melayu_santai" ? 35 : 15,
          emoji_level: 15,
          promo_intensity: 20,
          response_length: "adaptive",
          enable_deep_reasoning: true,
          enable_conversation_memory: true,
          avoid_topics: persona.topicsToAvoid,
          approved_claims: persona.approvedClaims,
          preferred_cta: persona.preferredCta,
        },
      },
    });
  } catch {
    // Local persona remains authoritative when offline; next sync retries cleanly.
  }
}

// ---------------------------------------------------------------------------
// 4. Content Generation & Human Touch Engine (GLM 5.3 Flash + DeepSeek V4.1)
// ---------------------------------------------------------------------------
export async function generatePlatformContent(params: {
  email: string;
  token?: string;
  platform: PlatformId;
  idea: string;
  goal: string;
  persona: BusinessPersona;
  product?: ProductItem | null;
  language: "ms" | "en";
}): Promise<{ text: string; replies?: string[]; creditsLeft?: number }> {
  const { email, token, platform, idea, goal, persona, product, language } = params;
  const briefLines = [
    `Produk / servis: ${product?.name || persona.productsSummary || persona.businessName || "Bisnes saya"}`,
    product?.approvedBenefits ? `USP: ${product.approvedBenefits}` : persona.approvedClaims ? `USP: ${persona.approvedClaims}` : "",
    product?.price ? `Tawaran istimewa: ${product.price}` : "",
    `Masalah yang diselesaikan: ${sanitizeUntrustedSocialText(idea, 500)}`,
    persona.targetAudience ? `Sasaran audiens: ${persona.targetAudience}` : "",
    persona.topicsToAvoid ? `Topik dielakkan: ${persona.topicsToAvoid}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  // Threads uses dedicated /api/threads/generate when authenticated, else /api/generate
  if (platform === "threads") {
    try {
      const thData = await apiFetch<any>("/api/threads/generate", {
        method: "POST",
        token,
        body: {
          email,
          topic: `${idea} — ${product?.name || persona.businessName}`,
          objective: goal,
          replyCount: 2,
          language,
          brandContext: briefLines,
        },
      });
      if (thData?.main) {
        return {
          text: String(thData.main).trim(),
          replies: Array.isArray(thData.replies) ? thData.replies.map(String) : [],
          creditsLeft: thData.creditsLeft,
        };
      }
    } catch {
      // Fall through cleanly to unified /api/generate
    }
  }

  try {
    const data = await apiFetch<any>("/api/generate", {
      method: "POST",
      token,
      body: {
        type: "text",
        email,
        platform,
        prompt: briefLines,
        contentStyle: goal,
        category: goal.toLowerCase().includes("jual") || goal.toLowerCase().includes("promo") ? "sales" : "education",
        tone: persona.writingStyle === "professional_corporate" ? "profesional" : "santai",
        audience: product?.targetAudience || persona.targetAudience,
        productType: product?.name || persona.productsSummary,
        language,
        ctaLink: product?.purchaseLink || undefined,
        contentWizardCopy: true,
      },
    });
    return {
      text: String(data?.output || "").trim(),
      creditsLeft: typeof data?.creditsLeft === "number" ? data.creditsLeft : undefined,
    };
  } catch (err: any) {
    // Public preview fallback via /api/extension/generate ONLY for unauthenticated trial onboarding previews
    if (!token) {
      const ext = await apiFetch<any>("/api/extension/generate", {
        method: "POST",
        body: {
          mode: "comment",
          postContext: `${briefLines}\nPlatform: ${platform}\nMatlamat: ${goal}`,
          systemPrompt:
            language === "ms"
              ? `Anda pembantu media sosial untuk ${persona.businessName || "usahawan Malaysia"}. Tulis 1 post ${platform} yang natural, berperenggan kemas, dalam Bahasa Melayu Malaysia. Sifar AI slop, sifar fakta rekaan.`
              : `You are a social media assistant for ${persona.businessName || "a small business"}. Write 1 crisp, natural ${platform} post with clean paragraphs. Zero AI clichés, zero invented claims.`,
        },
      });
      if (ext?.comment) {
        return { text: String(ext.comment).trim() };
      }
    }
    throw err;
  }
}

export async function generateHumanTouchReply(params: {
  email: string;
  token?: string;
  postExcerpt: string;
  commentText: string;
  authorHandle: string;
  persona: BusinessPersona;
}): Promise<{ reply: string; requiresHumanReview: boolean; reason?: string; skip?: boolean }> {
  const safePost = sanitizeUntrustedSocialText(params.postExcerpt, 600);
  const safeComment = sanitizeUntrustedSocialText(params.commentText, 500);

  // Uses SkrivaFlow V2 Intelligent Model Routing (GLM 5.3 Flash + DeepSeek V4.1 Flash 1017 P1 + P0 safety)
  try {
    const res = await apiFetch<any>("/api/flow/v2/engine/respond", {
      method: "POST",
      token: params.token,
      body: {
        client_id: params.email.trim().toLowerCase(),
        task_type: "autoreply",
        post_context: safePost,
        incoming_text: safeComment,
        author_handle: params.authorHandle,
      },
    });
    const decision = String(res?.qualityGate?.decision || res?.decision || "").toUpperCase();
    if (decision === "HUMAN_REVIEW" || res?.route?.level === "P0") {
      return {
        reply: res?.reply || "",
        requiresHumanReview: true,
        reason: "Topik sensitif (perubatan / kewangan / undang-undang) — perlukan pengesahan anda.",
      };
    }
    if (decision === "SKIP" || res?.skip) {
      return { reply: "", requiresHumanReview: false, skip: true };
    }
    if (res?.reply) {
      return { reply: String(res.reply).trim(), requiresHumanReview: false };
    }
  } catch {
    // Fallback to extension/generate with Human Touch instructions (still GLM 5.3 Flash server-side)
  }

  const fallback = await apiFetch<any>("/api/extension/generate", {
    method: "POST",
    body: {
      mode: "comment",
      postContext: `Post asal: ${safePost}\nKomen oleh ${params.authorHandle}: ${safeComment}`,
      systemPrompt: `Anda pembantu komunikasi sah untuk ${params.persona.businessName || "bisnes ini"}. Balas komen ini secara mesra, ringkas, tepat kepada isi dalam Bahasa Melayu Malaysia. Jangan guna frasa generik seperti "Betul sangat!" atau "Terima kasih atas perkongsian". Jangan reka testimoni, harga atau janji.`,
    },
  });
  return {
    reply: String(fallback?.comment || "").trim(),
    requiresHumanReview: false,
  };
}

// ---------------------------------------------------------------------------
// 5. Server-Side Publishing, Scheduling & Verified Daily Activity
// ---------------------------------------------------------------------------
export async function publishToThreads(params: {
  email: string;
  token?: string;
  text: string;
  replies?: string[];
  imageUrl?: string;
}): Promise<{ id?: string; permalink?: string }> {
  const data = await apiFetch<any>("/api/threads/publish", {
    method: "POST",
    token: params.token,
    body: {
      email: params.email.trim().toLowerCase(),
      text: params.text,
      replies: params.replies?.filter((r) => r.trim()) || [],
      imageUrl: params.imageUrl || undefined,
    },
  });
  return { id: data?.id || data?.postId, permalink: data?.permalink };
}

export async function replyToThreadsComment(params: {
  email: string;
  token?: string;
  replyToId: string;
  text: string;
}): Promise<{ ok: boolean; id?: string }> {
  const data = await apiFetch<any>("/api/threads/reply-to-comment", {
    method: "POST",
    token: params.token,
    body: {
      email: params.email.trim().toLowerCase(),
      replyToId: params.replyToId,
      text: params.text,
    },
  });
  return { ok: Boolean(data?.ok ?? true), id: data?.id };
}

export async function toggleThreadsAutopilotPause(
  email: string,
  paused: boolean,
  token?: string
): Promise<void> {
  try {
    await apiFetch("/api/threads/automation/pause", {
      method: "POST",
      token,
      body: { email: email.trim().toLowerCase(), paused },
    });
  } catch {
    // Non-blocking when user hasn't linked Threads yet
  }
}

export async function fetchVerifiedServerActivity(
  email: string,
  token?: string
): Promise<{ posts: ScheduledPost[]; summary: DailySummary }> {
  const q = encodeURIComponent(email.trim().toLowerCase());
  const posts: ScheduledPost[] = [];
  let verified = false;

  try {
    const queueRes = await apiFetch<any>(`/api/threads/automation/queue?email=${q}`, {
      token,
      timeoutMs: 12000,
    });
    const items = Array.isArray(queueRes?.items) ? queueRes.items : Array.isArray(queueRes?.queue) ? queueRes.queue : [];
    verified = true;
    for (const row of items) {
      const rawStatus = String(row.status || "scheduled").toLowerCase();
      posts.push({
        id: String(row.id || `th_${Math.random().toString(36).slice(2)}`),
        platform: "threads",
        content: String(row.text || row.content || row.caption || ""),
        scheduledAt: row.scheduled_at || row.scheduledAt || row.created_at || new Date().toISOString(),
        status:
          rawStatus === "published" || rawStatus === "posted"
            ? "published"
            : rawStatus === "failed"
              ? "failed"
              : rawStatus === "publishing"
                ? "publishing"
                : "scheduled",
        permalink: row.permalink || undefined,
        errorMessage: row.error_message || undefined,
        source: "server",
      });
    }
  } catch {
    // User may be offline or not yet authenticated on server
  }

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
  const needsAttentionCount = posts.filter(
    (p) => p.status === "failed" || p.status === "needs_review"
  ).length;

  return {
    posts,
    summary: {
      verifiedFromServer: verified,
      scheduledToday,
      publishedToday,
      repliedToday: 0,
      preparedForTomorrow,
      needsAttentionCount,
    },
  };
}

export async function fetchThreadsComments(
  email: string,
  postId: string,
  token?: string
): Promise<InboxComment[]> {
  try {
    const res = await apiFetch<any>("/api/threads/post-comments", {
      method: "POST",
      token,
      body: { email: email.trim().toLowerCase(), postId },
    });
    const list = Array.isArray(res?.comments) ? res.comments : [];
    return list.map((c: any) => ({
      id: String(c.id),
      platform: "threads" as PlatformId,
      postId,
      postExcerpt: String(c.rootPostText || ""),
      authorHandle: `@${String(c.username || "pengguna").replace(/^@/, "")}`,
      text: sanitizeUntrustedSocialText(String(c.text || ""), 500),
      createdAt: c.timestamp || new Date().toISOString(),
      intent: classifyCommentIntent(String(c.text || "")),
      status: c.replied ? "replied" : "unanswered",
    }));
  } catch {
    return [];
  }
}

export function classifyCommentIntent(text: string): InboxComment["intent"] {
  const s = text.toLowerCase();
  if (/\b(dos|insulin|ubat|hospital|saman|mahkamah|jamin untung|pelaburan)\b/i.test(s)) {
    return "needs_human";
  }
  if (/\b(harga|berapa|rm|order|beli|link|pm|dm|whatsapp|stok|cod|pos)\b/i.test(s)) {
    return "enquiry";
  }
  if (/\b(rosak|lambat|tipu|kecewa|refund|tak sampai|komplen|marah)\b/i.test(s)) {
    return "complaint";
  }
  if (/\?|macam mana|boleh ke|sesuai ke|cara|kenapa/i.test(s)) {
    return "question";
  }
  if (/\b(padu|terbaik|mantap|bagus|suka|sedap|cantik|tahniah)\b/i.test(s)) {
    return "compliment";
  }
  return "noise";
}

export async function createCheckoutUrl(params: {
  email: string;
  planId: "starter" | "autopilot" | "business";
  token?: string;
}): Promise<string | null> {
  try {
    const res = await apiFetch<any>("/api/checkout", {
      method: "POST",
      token: params.token,
      body: {
        email: params.email.trim().toLowerCase(),
        plan: params.planId,
        source: "skriva_mobile",
      },
    });
    return res?.url || res?.checkoutUrl || null;
  } catch {
    return null;
  }
}
