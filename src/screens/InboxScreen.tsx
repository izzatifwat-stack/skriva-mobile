import React, { useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import {
  AlertTriangle,
  Check,
  ExternalLink,
  MessageSquarePlus,
  Send,
  Sparkles,
  UserPlus,
} from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import { useI18n } from "../i18n/I18nContext";
import { useAppState } from "../context/AppStateContext";
import { RADIUS, SPACING, TYPOGRAPHY } from "../theme/tokens";
import {
  BottomSheet,
  CapabilityTag,
  EmptyState,
  Hairline,
  PrimaryButton,
  SecondaryButton,
  SurfaceField,
  triggerHaptic,
} from "../components/ui";
import { getOfficialDeepLink, PLATFORM_ADAPTERS } from "../adapters/platformCapabilities";
import {
  fetchThreadsComments,
  generateHumanTouchReply,
  replyToThreadsComment,
  sanitizeUntrustedSocialText,
} from "../services/skrivaApi";
import { InboxComment, PlatformId } from "../types";

type InboxSubTab = "comments" | "engage" | "discover";

export function InboxScreen() {
  const { colors } = useTheme();
  const { lang, t } = useI18n();
  const {
    session,
    persona,
    posts,
    accounts,
    comments,
    setComments,
    engageQueue,
    addEngageOpportunity,
    markEngageCompleted,
  } = useAppState();

  const [subTab, setSubTab] = useState<InboxSubTab>("comments");
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});

  // Assisted Smart Engage Composer sheet
  const [engageSheetOpen, setEngageSheetOpen] = useState(false);
  const [engagePlatform, setEngagePlatform] = useState<PlatformId>("threads");
  const [engageHandle, setEngageHandle] = useState("");
  const [engageUrl, setEngageUrl] = useState("");
  const [engageContext, setEngageContext] = useState("");
  const [engageGenerating, setEngageGenerating] = useState(false);

  const handleRefreshComments = async () => {
    if (!session) return;
    setRefreshing(true);
    try {
      const threadsPublished = posts.filter((p) => p.platform === "threads" && p.status === "published").slice(0, 3);
      const collected: InboxComment[] = [];
      for (const p of threadsPublished) {
        const list = await fetchThreadsComments(session.email, p.id, session.token);
        collected.push(...list);
      }
      if (collected.length > 0) {
        setComments((prev) => {
          const existingIds = new Set(prev.map((c) => c.id));
          return [...collected.filter((c) => !existingIds.has(c.id)), ...prev];
        });
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleGenerateReply = async (comment: InboxComment) => {
    if (!session || comment.status === "replied") return;
    setBusyId(comment.id);
    try {
      const res = await generateHumanTouchReply({
        email: session.email,
        token: session.token,
        postExcerpt: comment.postExcerpt,
        commentText: comment.text,
        authorHandle: comment.authorHandle,
        persona,
      });
      if (res.skip) {
        setComments((prev) =>
          prev.map((c) => (c.id === comment.id ? { ...c, status: "dismissed" } : c))
        );
        return;
      }
      setDraftEdits((prev) => ({ ...prev, [comment.id]: res.reply }));
      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id
            ? {
                ...c,
                suggestedReply: res.reply,
                status: res.requiresHumanReview ? "needs_human" : "draft_ready",
                requiresHumanReview: res.requiresHumanReview,
                reviewReason: res.reason,
              }
            : c
        )
      );
      triggerHaptic("success");
    } catch (err: any) {
      Alert.alert("Skriva", err?.message || "Gagal menjana cadangan balasan.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSendReply = async (comment: InboxComment) => {
    if (!session || comment.status === "replied") return; // Duplicate-reply lock
    const text = (draftEdits[comment.id] ?? comment.suggestedReply ?? "").trim();
    if (!text) return;

    const acc = accounts.find((a) => a.platform === comment.platform);
    if (comment.platform === "threads" && acc?.connected) {
      setBusyId(comment.id);
      try {
        await replyToThreadsComment({
          email: session.email,
          token: session.token,
          replyToId: comment.id,
          text,
        });
        setComments((prev) =>
          prev.map((c) =>
            c.id === comment.id ? { ...c, status: "replied", repliedText: text } : c
          )
        );
        triggerHaptic("success");
      } catch (err: any) {
        Alert.alert("Skriva", err?.message || "Gagal hantar balasan terus.");
      } finally {
        setBusyId(null);
      }
      return;
    }

    await Clipboard.setStringAsync(text);
    triggerHaptic("success");
    Linking.openURL(getOfficialDeepLink(comment.platform)).catch(() => {});
  };

  const handleCreateEngageDraft = async () => {
    if (!session || !engageContext.trim()) {
      Alert.alert("Skriva", lang === "ms" ? "Tampal teks post awam dahulu." : "Paste the public post context first.");
      return;
    }
    setEngageGenerating(true);
    try {
      const safeContext = sanitizeUntrustedSocialText(engageContext, 600);
      const res = await generateHumanTouchReply({
        email: session.email,
        token: session.token,
        postExcerpt: safeContext,
        commentText: safeContext,
        authorHandle: engageHandle.trim() || "@prospek",
        persona,
      });
      await addEngageOpportunity({
        id: `eng_${Date.now()}`,
        platform: engagePlatform,
        authorHandle: engageHandle.trim() || "@prospek",
        postUrl: engageUrl.trim() || getOfficialDeepLink(engagePlatform),
        postContext: safeContext,
        relevanceReason:
          lang === "ms"
            ? `Berkaitan dengan audiens ${persona.targetAudience || "bisnes anda"}`
            : `Relevant to ${persona.targetAudience || "your business audience"}`,
        suggestedComment: res.reply,
        completed: false,
        kind: "discussion",
      });
      setEngageHandle("");
      setEngageUrl("");
      setEngageContext("");
      setEngageSheetOpen(false);
      triggerHaptic("success");
    } catch (err: any) {
      Alert.alert("Skriva", err?.message || "Gagal menjana komen bernas.");
    } finally {
      setEngageGenerating(false);
    }
  };

  const handleCopyAndOpenEngage = async (id: string, commentText: string, platform: PlatformId, url: string) => {
    await Clipboard.setStringAsync(commentText);
    await markEngageCompleted(id);
    triggerHaptic("success");
    Linking.openURL(getOfficialDeepLink(platform, url)).catch(() => {});
  };

  const activeComments = comments.filter((c) => c.status !== "dismissed");

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: SPACING.xl,
          paddingTop: SPACING.xl,
          paddingBottom: SPACING.huge,
          gap: SPACING.xl,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefreshComments} tintColor={colors.accent} />
        }
      >
        <View style={{ gap: SPACING.xs }}>
          <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>{t.inbox.title}</Text>
          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
            {lang === "ms"
              ? "Balas komen & bina perbualan bermakna dengan suara bisnes anda."
              : "Answer comments and join meaningful conversations in your brand voice."}
          </Text>
        </View>

        {/* Sub-Tabs */}
        <View
          style={{
            flexDirection: "row",
            backgroundColor: colors.surfaceSubtle,
            borderRadius: RADIUS.md,
            padding: 4,
          }}
        >
          {(
            [
              ["comments", t.inbox.tabComments],
              ["engage", t.inbox.tabEngage],
              ["discover", t.inbox.tabDiscover],
            ] as const
          ).map(([id, label]) => (
            <Pressable
              key={id}
              onPress={() => {
                triggerHaptic("light");
                setSubTab(id);
              }}
              style={{
                flex: 1,
                minHeight: 38,
                borderRadius: RADIUS.sm + 2,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: subTab === id ? colors.surface : "transparent",
              }}
            >
              <Text
                style={[
                  TYPOGRAPHY.captionStrong,
                  { color: subTab === id ? colors.textPrimary : colors.textMuted, fontSize: 12 },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* TAB 1: Smart Inbox (Comments on User's Own Posts) */}
        {subTab === "comments" && (
          <View style={{ gap: SPACING.lg }}>
            {activeComments.length === 0 ? (
              <EmptyState
                title={t.inbox.emptyComments}
                body={t.inbox.emptyCommentsSub}
                actionLabel={t.inbox.refresh}
                onAction={handleRefreshComments}
              />
            ) : (
              activeComments.map((c) => {
                const draftText = draftEdits[c.id] ?? c.suggestedReply ?? "";
                const adapter = PLATFORM_ADAPTERS[c.platform];
                return (
                  <View
                    key={c.id}
                    style={{
                      padding: SPACING.lg,
                      borderRadius: RADIUS.lg,
                      borderWidth: 1,
                      borderColor: c.requiresHumanReview ? colors.warning : colors.borderStrong,
                      backgroundColor: colors.surface,
                      gap: SPACING.md,
                    }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>
                        {c.authorHandle} · {adapter.name}
                      </Text>
                      <Text style={[TYPOGRAPHY.micro, { color: colors.textMuted, textTransform: "uppercase" }]}>
                        {c.intent}
                      </Text>
                    </View>

                    <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>{c.text}</Text>

                    {c.requiresHumanReview && (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: SPACING.sm,
                          padding: SPACING.sm,
                          borderRadius: RADIUS.sm,
                          backgroundColor: colors.warningSoft,
                        }}
                      >
                        <AlertTriangle size={15} color={colors.warning} />
                        <Text style={[TYPOGRAPHY.caption, { color: colors.warning, flex: 1 }]}>
                          {c.reviewReason || t.inbox.humanReviewWarning}
                        </Text>
                      </View>
                    )}

                    {c.status === "replied" ? (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Check size={15} color={colors.success} />
                        <Text style={[TYPOGRAPHY.captionStrong, { color: colors.success }]}>
                          {lang === "ms" ? "Telah dibalas" : "Replied"}
                        </Text>
                      </View>
                    ) : (
                      <>
                        {draftText ? (
                          <TextInput
                            value={draftText}
                            onChangeText={(val) => setDraftEdits((prev) => ({ ...prev, [c.id]: val }))}
                            multiline
                            style={{
                              minHeight: 72,
                              borderRadius: RADIUS.md,
                              borderWidth: 1,
                              borderColor: colors.borderStrong,
                              backgroundColor: colors.surfaceSubtle,
                              color: colors.textPrimary,
                              padding: SPACING.md,
                              fontSize: 14,
                              textAlignVertical: "top",
                            }}
                          />
                        ) : null}

                        <View style={{ flexDirection: "row", gap: SPACING.sm }}>
                          {!draftText ? (
                            <PrimaryButton
                              label={t.inbox.generateReply}
                              onPress={() => handleGenerateReply(c)}
                              loading={busyId === c.id}
                              icon={<Sparkles size={15} color={colors.accentText} />}
                              style={{ flex: 1 }}
                            />
                          ) : (
                            <PrimaryButton
                              label={adapter.autoReply === "auto" ? t.inbox.sendReply : t.inbox.copyReply}
                              onPress={() => handleSendReply(c)}
                              loading={busyId === c.id}
                              icon={<Send size={15} color={colors.accentText} />}
                              style={{ flex: 1 }}
                            />
                          )}
                          <SecondaryButton
                            label={t.inbox.dismiss}
                            onPress={() =>
                              setComments((prev) =>
                                prev.map((x) => (x.id === c.id ? { ...x, status: "dismissed" } : x))
                              )
                            }
                          />
                        </View>
                      </>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* TAB 2: Smart Engage (Transparent 1-Tap User-Assisted Workflow) */}
        {subTab === "engage" && (
          <View style={{ gap: SPACING.lg }}>
            <View
              style={{
                padding: SPACING.md,
                borderRadius: RADIUS.md,
                backgroundColor: colors.surfaceSubtle,
                gap: SPACING.xs,
              }}
            >
              <CapabilityTag support="assisted" label={t.common.assistedLabel} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                {t.inbox.engageNote}
              </Text>
            </View>

            <PrimaryButton
              label={lang === "ms" ? "Draf Komen Untuk Post Awam" : "Draft Comment for Public Post"}
              onPress={() => setEngageSheetOpen(true)}
              icon={<MessageSquarePlus size={17} color={colors.accentText} />}
            />

            {engageQueue.length === 0 ? (
              <EmptyState
                title={lang === "ms" ? "Belum ada giliran interaksi" : "No engagement drafts yet"}
                body={
                  lang === "ms"
                    ? "Tampal teks post prospek atau topik niche anda — Skriva hasilkan komen bernas tanpa ayat robot."
                    : "Paste a relevant public post — Skriva writes a thoughtful, human comment ready in one tap."
                }
              />
            ) : (
              engageQueue.map((item) => (
                <View
                  key={item.id}
                  style={{
                    padding: SPACING.lg,
                    borderRadius: RADIUS.lg,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    backgroundColor: colors.surface,
                    gap: SPACING.md,
                  }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>
                      {item.authorHandle} · {PLATFORM_ADAPTERS[item.platform].name}
                    </Text>
                    {item.completed && (
                      <Text style={[TYPOGRAPHY.micro, { color: colors.success }]}>
                        {lang === "ms" ? "SELESAI" : "DONE"}
                      </Text>
                    )}
                  </View>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                    {item.relevanceReason}
                  </Text>
                  <Text numberOfLines={2} style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    "{item.postContext}"
                  </Text>
                  <Hairline />
                  <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                    {item.suggestedComment}
                  </Text>
                  <PrimaryButton
                    label={lang === "ms" ? "Salin Komen & Buka Post" : "Copy Comment & Open Post"}
                    onPress={() =>
                      handleCopyAndOpenEngage(item.id, item.suggestedComment, item.platform, item.postUrl)
                    }
                    icon={<ExternalLink size={16} color={colors.accentText} />}
                  />
                </View>
              ))
            )}
          </View>
        )}

        {/* TAB 3: Smart Discover (Transparent Account Discovery — No Bulk Following) */}
        {subTab === "discover" && (
          <View style={{ gap: SPACING.lg }}>
            <View
              style={{
                padding: SPACING.lg,
                borderRadius: RADIUS.lg,
                borderWidth: 1,
                borderColor: colors.borderStrong,
                backgroundColor: colors.surface,
                gap: SPACING.md,
              }}
            >
              <CapabilityTag support="assisted" label={t.common.assistedLabel} />
              <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                {lang === "ms" ? "Cari Komuniti & Prospek Niche Anda" : "Discover Relevant Niche Accounts"}
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                {lang === "ms"
                  ? `Buka carian rasmi untuk niche "${persona.industry || persona.productsSummary || "bisnes anda"}" supaya anda boleh nilai profil dan ikut secara organik tanpa risiko sekatan akaun.`
                  : `Open official discovery search for "${persona.industry || persona.productsSummary || "your niche"}" so you can review profiles and follow organically.`}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm }}>
                {(["threads", "facebook", "instagram", "tiktok"] as PlatformId[]).map((pid) => (
                  <SecondaryButton
                    key={pid}
                    label={`${PLATFORM_ADAPTERS[pid].name}`}
                    onPress={() => Linking.openURL(getOfficialDeepLink(pid)).catch(() => {})}
                    icon={<UserPlus size={15} color={colors.textPrimary} />}
                  />
                ))}
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Assisted Smart Engage Sheet */}
      <BottomSheet
        visible={engageSheetOpen}
        title={lang === "ms" ? "Smart Engage · Draf Komen" : "Smart Engage · Draft Comment"}
        onClose={() => setEngageSheetOpen(false)}
      >
        <View style={{ flexDirection: "row", gap: SPACING.sm }}>
          {(["threads", "facebook", "instagram", "tiktok"] as PlatformId[]).map((pid) => (
            <Pressable
              key={pid}
              onPress={() => setEngagePlatform(pid)}
              style={{
                flex: 1,
                minHeight: 38,
                borderRadius: RADIUS.md,
                borderWidth: 1,
                borderColor: engagePlatform === pid ? colors.accent : colors.borderStrong,
                backgroundColor: engagePlatform === pid ? colors.accentSoft : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={[
                  TYPOGRAPHY.micro,
                  { color: engagePlatform === pid ? colors.accent : colors.textSecondary },
                ]}
              >
                {PLATFORM_ADAPTERS[pid].name}
              </Text>
            </Pressable>
          ))}
        </View>
        <SurfaceField
          label={lang === "ms" ? "Nama akaun / penulis (pilihan)" : "Account handle (optional)"}
          value={engageHandle}
          onChangeText={setEngageHandle}
          placeholder="@usahawan_kl"
        />
        <SurfaceField
          label={lang === "ms" ? "Pautan post asal (pilihan)" : "Original post link (optional)"}
          value={engageUrl}
          onChangeText={setEngageUrl}
          placeholder="https://www.threads.com/..."
        />
        <SurfaceField
          label={lang === "ms" ? "Teks / konteks post asal *" : "Original post text *"}
          value={engageContext}
          onChangeText={setEngageContext}
          placeholder={
            lang === "ms"
              ? "Tampal teks post yang anda mahu balas secara bernas..."
              : "Paste the post you want to respond to thoughtfully..."
          }
          multiline
        />
        <PrimaryButton
          label={lang === "ms" ? "Jana Komen Human Touch" : "Generate Human Touch Comment"}
          onPress={handleCreateEngageDraft}
          loading={engageGenerating}
          icon={<Sparkles size={16} color={colors.accentText} />}
        />
      </BottomSheet>
    </View>
  );
}
