import React, { useMemo, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { Calendar, Clock, ExternalLink, Pencil } from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import { useI18n } from "../i18n/I18nContext";
import { useAppState } from "../context/AppStateContext";
import { RADIUS, SPACING, TYPOGRAPHY } from "../theme/tokens";
import {
  BottomSheet,
  EmptyState,
  Hairline,
  PrimaryButton,
  SecondaryButton,
  triggerHaptic,
} from "../components/ui";
import { PLATFORM_ADAPTERS } from "../adapters/platformCapabilities";
import { PostStatus, ScheduledPost } from "../types";

type FilterKey = "today" | "upcoming" | "published" | "drafts" | "attention";

export function ScheduleScreen({ onCreatePress }: { onCreatePress: () => void }) {
  const { colors } = useTheme();
  const { lang, t } = useI18n();
  const { posts, syncing, refreshLiveStatus, updatePost } = useAppState();

  const [filter, setFilter] = useState<FilterKey>("today");
  const [editing, setEditing] = useState<ScheduledPost | null>(null);
  const [editBody, setEditBody] = useState("");
  const [rescheduleOffsetHrs, setRescheduleOffsetHrs] = useState<number>(3);

  const todayKey = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      if (filter === "today") return p.scheduledAt.slice(0, 10) === todayKey && p.status !== "draft";
      if (filter === "upcoming") return p.status === "scheduled" && p.scheduledAt.slice(0, 10) >= todayKey;
      if (filter === "published") return p.status === "published";
      if (filter === "drafts") return p.status === "draft";
      return p.status === "needs_review" || p.status === "failed";
    });
  }, [posts, filter, todayKey]);

  const statusMeta = (status: PostStatus) => {
    switch (status) {
      case "published":
        return { label: lang === "ms" ? "Diterbitkan" : "Published", fg: colors.success, bg: colors.successSoft };
      case "publishing":
        return { label: lang === "ms" ? "Sedang Siar" : "Publishing", fg: colors.accent, bg: colors.accentSoft };
      case "failed":
        return { label: lang === "ms" ? "Gagal" : "Failed", fg: colors.danger, bg: colors.dangerSoft };
      case "needs_review":
        return { label: lang === "ms" ? "Perlu Semakan" : "Needs Review", fg: colors.warning, bg: colors.warningSoft };
      case "draft":
        return { label: lang === "ms" ? "Draf" : "Draft", fg: colors.textMuted, bg: colors.surfaceSubtle };
      default:
        return { label: lang === "ms" ? "Dijadualkan" : "Scheduled", fg: colors.accent, bg: colors.accentSoft };
    }
  };

  const openEditor = (post: ScheduledPost) => {
    setEditing(post);
    setEditBody(post.content);
    setRescheduleOffsetHrs(3);
  };

  const saveEdit = async () => {
    if (!editing) return;
    const nextTime = new Date(Date.now() + rescheduleOffsetHrs * 3600_000).toISOString();
    await updatePost(editing.id, {
      content: editBody.trim() || editing.content,
      scheduledAt: nextTime,
      status: editing.status === "draft" || editing.status === "needs_review" ? "scheduled" : editing.status,
    });
    triggerHaptic("success");
    setEditing(null);
  };

  const filters: { key: FilterKey; label: string }[] = [
    { key: "today", label: t.schedule.filters.today },
    { key: "upcoming", label: t.schedule.filters.upcoming },
    { key: "published", label: t.schedule.filters.published },
    { key: "drafts", label: t.schedule.filters.drafts },
    { key: "attention", label: t.schedule.filters.attention },
  ];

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
          <RefreshControl refreshing={syncing} onRefresh={refreshLiveStatus} tintColor={colors.accent} />
        }
      >
        <View style={{ gap: SPACING.xs }}>
          <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>{t.schedule.title}</Text>
          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>{t.schedule.subtitle}</Text>
        </View>

        {/* Horizontal Filter Strip */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SPACING.sm }}>
          {filters.map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => {
                  triggerHaptic("light");
                  setFilter(f.key);
                }}
                style={{
                  minHeight: 40,
                  paddingHorizontal: SPACING.lg,
                  borderRadius: RADIUS.pill,
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.borderStrong,
                  backgroundColor: active ? colors.accentSoft : "transparent",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={[
                    TYPOGRAPHY.captionStrong,
                    { color: active ? colors.accent : colors.textSecondary },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Suggested Best Posting Time Hint */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: SPACING.sm,
            padding: SPACING.md,
            borderRadius: RADIUS.md,
            backgroundColor: colors.surfaceSubtle,
          }}
        >
          <Clock size={15} color={colors.accent} />
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, flex: 1 }]}>
            {lang === "ms"
              ? "Waktu cadangan aktif Malaysia: 8:30 pagi · 1:00 petang · 8:30 malam"
              : "Recommended Malaysian peak windows: 8:30 AM · 1:00 PM · 8:30 PM"}
          </Text>
        </View>

        {/* Posts List */}
        {filtered.length === 0 ? (
          <EmptyState
            title={t.schedule.emptyTitle}
            body={t.schedule.emptyBody}
            actionLabel={t.home.createNow}
            onAction={onCreatePress}
          />
        ) : (
          <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
            {filtered.map((post) => {
              const meta = statusMeta(post.status);
              const adapter = PLATFORM_ADAPTERS[post.platform];
              const dt = new Date(post.scheduledAt);
              const timeStr = isNaN(dt.getTime())
                ? post.scheduledAt
                : dt.toLocaleString(lang === "ms" ? "ms-MY" : "en-MY", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  });

              return (
                <View key={post.id}>
                  <View style={{ paddingVertical: SPACING.lg, gap: SPACING.sm }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.sm }}>
                        <Text style={[TYPOGRAPHY.captionStrong, { color: colors.textPrimary }]}>
                          {adapter.name}
                        </Text>
                        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>· {timeStr}</Text>
                      </View>
                      <View
                        style={{
                          paddingHorizontal: SPACING.sm,
                          paddingVertical: 3,
                          borderRadius: RADIUS.pill,
                          backgroundColor: meta.bg,
                        }}
                      >
                        <Text style={[TYPOGRAPHY.micro, { color: meta.fg }]}>{meta.label}</Text>
                      </View>
                    </View>

                    <Text
                      numberOfLines={3}
                      style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}
                    >
                      {post.content}
                    </Text>

                    {post.errorMessage ? (
                      <Text style={[TYPOGRAPHY.caption, { color: colors.danger }]}>
                        {post.errorMessage}
                      </Text>
                    ) : null}

                    <View style={{ flexDirection: "row", gap: SPACING.sm, marginTop: SPACING.xs }}>
                      {post.status !== "published" && (
                        <Pressable
                          onPress={() => openEditor(post)}
                          style={{
                            minHeight: 36,
                            paddingHorizontal: SPACING.md,
                            borderRadius: RADIUS.pill,
                            borderWidth: 1,
                            borderColor: colors.borderStrong,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <Pencil size={13} color={colors.textSecondary} />
                          <Text style={[TYPOGRAPHY.captionStrong, { color: colors.textSecondary }]}>
                            {t.schedule.reschedule}
                          </Text>
                        </Pressable>
                      )}
                      {post.permalink ? (
                        <Pressable
                          onPress={() => Linking.openURL(post.permalink!).catch(() => {})}
                          style={{
                            minHeight: 36,
                            paddingHorizontal: SPACING.md,
                            borderRadius: RADIUS.pill,
                            borderWidth: 1,
                            borderColor: colors.borderStrong,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <ExternalLink size={13} color={colors.accent} />
                          <Text style={[TYPOGRAPHY.captionStrong, { color: colors.accent }]}>
                            {t.schedule.openPost}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                  <Hairline />
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Edit & Reschedule Sheet */}
      <BottomSheet
        visible={Boolean(editing)}
        title={t.schedule.reschedule}
        onClose={() => setEditing(null)}
      >
        <TextInput
          value={editBody}
          onChangeText={setEditBody}
          multiline
          style={{
            minHeight: 130,
            borderRadius: RADIUS.md,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            backgroundColor: colors.surfaceSubtle,
            color: colors.textPrimary,
            padding: SPACING.md,
            fontSize: 15,
            textAlignVertical: "top",
          }}
        />
        <View style={{ gap: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.captionStrong, { color: colors.textSecondary }]}>
            {lang === "ms" ? "Pilih masa siaran baharu" : "Pick new publish time"}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm }}>
            {[
              { hrs: 1, label: "+1 jam" },
              { hrs: 3, label: "+3 jam" },
              { hrs: 12, label: "Esok pagi" },
              { hrs: 24, label: "Esok waktu sama" },
            ].map((slot) => (
              <Pressable
                key={slot.hrs}
                onPress={() => setRescheduleOffsetHrs(slot.hrs)}
                style={{
                  minHeight: 38,
                  paddingHorizontal: SPACING.md,
                  borderRadius: RADIUS.pill,
                  borderWidth: 1,
                  borderColor: rescheduleOffsetHrs === slot.hrs ? colors.accent : colors.borderStrong,
                  backgroundColor: rescheduleOffsetHrs === slot.hrs ? colors.accentSoft : "transparent",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={[
                    TYPOGRAPHY.captionStrong,
                    { color: rescheduleOffsetHrs === slot.hrs ? colors.accent : colors.textSecondary },
                  ]}
                >
                  {slot.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: SPACING.md }}>
          <SecondaryButton label={t.common.cancel} onPress={() => setEditing(null)} style={{ flex: 1 }} />
          <PrimaryButton
            label={t.schedule.approvePublish}
            onPress={saveEdit}
            icon={<Calendar size={16} color={colors.accentText} />}
            style={{ flex: 2 }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}
