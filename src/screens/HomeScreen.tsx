import React from "react";
import { Pressable, RefreshControl, ScrollView, Switch, Text, View } from "react-native";
import { AlertCircle, ChevronRight, PauseCircle, PlayCircle, Plus, SlidersHorizontal } from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import { useI18n } from "../i18n/I18nContext";
import { useAppState } from "../context/AppStateContext";
import { RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from "../theme/tokens";
import {
  Hairline,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  SkrivaLogo,
  triggerHaptic,
} from "../components/ui";
import { PLATFORM_ADAPTERS } from "../adapters/platformCapabilities";
import { MainTabId } from "../types";

function getGreetingKey(): "morning" | "afternoon" | "evening" | "night" {
  const hr = new Date().getHours();
  if (hr < 12) return "morning";
  if (hr < 15) return "afternoon";
  if (hr < 19) return "evening";
  return "night";
}

export function HomeScreen({
  onNavigateTab,
  onOpenAutopilot,
}: {
  onNavigateTab: (tab: MainTabId) => void;
  onOpenAutopilot: () => void;
}) {
  const { colors } = useTheme();
  const { lang, t } = useI18n();
  const {
    session,
    persona,
    accounts,
    autopilot,
    dailySummary,
    syncing,
    refreshLiveStatus,
    updateAutopilot,
    toggleEmergencyPause,
  } = useAppState();

  const greeting = t.greetings[getGreetingKey()];
  const firstName = (session?.name || persona.businessName || "Usahawan").split(" ")[0];
  const connectedCount = accounts.filter((a) => a.connected).length;
  const isWorking = autopilot.globalActive && !autopilot.emergencyPaused;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        paddingHorizontal: SPACING.xl,
        paddingTop: SPACING.xl,
        paddingBottom: SPACING.huge,
        gap: SPACING.xxl,
      }}
      refreshControl={
        <RefreshControl refreshing={syncing} onRefresh={refreshLiveStatus} tintColor={colors.accent} />
      }
    >
      {/* Header: Official Logo + Quiet Greeting */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <SkrivaLogo size={26} />
        <Pressable
          onPress={onOpenAutopilot}
          hitSlop={10}
          style={{
            minHeight: 38,
            paddingHorizontal: SPACING.md,
            borderRadius: RADIUS.pill,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
          }}
        >
          <SlidersHorizontal size={14} color={colors.textSecondary} />
          <Text style={[TYPOGRAPHY.captionStrong, { color: colors.textSecondary }]}>Autopilot</Text>
        </Pressable>
      </View>

      <View style={{ gap: SPACING.xs }}>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
          {greeting}, {firstName}
        </Text>
        <Text style={[TYPOGRAPHY.display, { color: colors.textPrimary }]}>
          {autopilot.emergencyPaused
            ? t.home.paused
            : isWorking
              ? t.home.working
              : t.home.paused}
        </Text>
        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
          {autopilot.emergencyPaused
            ? t.home.emergencyPaused
            : dailySummary.needsAttentionCount === 0
              ? t.home.allDone
              : lang === "ms"
                ? `${dailySummary.needsAttentionCount} item memerlukan semakan ringkas anda.`
                : `${dailySummary.needsAttentionCount} items need your quick review.`}
        </Text>
      </View>

      {/* Primary Autopilot Control + Emergency Kill Switch */}
      <View
        style={{
          padding: SPACING.xl,
          borderRadius: RADIUS.lg,
          borderWidth: 1,
          borderColor: autopilot.emergencyPaused ? colors.danger : colors.borderStrong,
          backgroundColor: colors.surface,
          gap: SPACING.lg,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.sm, flex: 1 }}>
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: autopilot.emergencyPaused
                  ? colors.danger
                  : isWorking
                    ? colors.success
                    : colors.textMuted,
              }}
            />
            <View>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>
                {isWorking ? t.home.autopilotOn : t.home.autopilotOff}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                {autopilot.mode === "review"
                  ? lang === "ms"
                    ? "Mod Semak Dahulu · Selamat"
                    : "Review-Before-Publish Mode"
                  : lang === "ms"
                    ? `${autopilot.postsPerDay} siaran/hari · Pelayan aktif`
                    : `${autopilot.postsPerDay} posts/day · Server active`}
              </Text>
            </View>
          </View>
          <Switch
            value={isWorking}
            onValueChange={(val) => {
              triggerHaptic("medium");
              updateAutopilot({ globalActive: val, emergencyPaused: false });
            }}
            trackColor={{ false: colors.borderStrong, true: colors.accent }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Hairline />

        <View style={{ flexDirection: "row", gap: SPACING.md }}>
          <PrimaryButton
            label={t.home.createNow}
            onPress={() => onNavigateTab("create")}
            icon={<Plus size={18} color={colors.accentText} />}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            label={autopilot.emergencyPaused ? t.home.resumeBtn : t.home.emergencyPauseBtn}
            onPress={() => {
              triggerHaptic("medium");
              toggleEmergencyPause();
            }}
            danger={!autopilot.emergencyPaused}
            icon={
              autopilot.emergencyPaused ? (
                <PlayCircle size={16} color={colors.textPrimary} />
              ) : (
                <PauseCircle size={16} color={colors.danger} />
              )
            }
          />
        </View>
      </View>

      {/* Smart Daily Report — Strictly Verified Counts (No Fake Data) */}
      <View>
        <SectionHeader
          title={t.home.dailyReportTitle}
          actionLabel={lang === "ms" ? "Lihat Jadual" : "View Schedule"}
          onAction={() => onNavigateTab("schedule")}
        />
        <View
          style={{
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: colors.border,
          }}
        >
          {[
            { label: t.home.scheduledToday(dailySummary.scheduledToday), value: dailySummary.scheduledToday },
            { label: t.home.publishedToday(dailySummary.publishedToday), value: dailySummary.publishedToday },
            { label: t.home.repliedToday(dailySummary.repliedToday), value: dailySummary.repliedToday },
            { label: t.home.preparedTomorrow(dailySummary.preparedForTomorrow), value: dailySummary.preparedForTomorrow },
          ].map((row, index) => (
            <View key={row.label}>
              <View
                style={{
                  minHeight: TOUCH_TARGET,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingVertical: SPACING.sm,
                }}
              >
                <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>{row.label}</Text>
                <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>{row.value}</Text>
              </View>
              {index < 3 && <Hairline />}
            </View>
          ))}
        </View>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: SPACING.sm }]}>
          {t.home.dailyReportSub}
        </Text>
      </View>

      {/* Needs Attention */}
      <View>
        <SectionHeader
          title={t.home.needsAttention}
          actionLabel={dailySummary.needsAttentionCount > 0 ? "Inbox" : undefined}
          onAction={() => onNavigateTab("inbox")}
        />
        {dailySummary.needsAttentionCount === 0 ? (
          <View
            style={{
              paddingVertical: SPACING.lg,
              paddingHorizontal: SPACING.lg,
              borderRadius: RADIUS.md,
              backgroundColor: colors.surfaceSubtle,
            }}
          >
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              {t.home.noAttention}
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={() => onNavigateTab("inbox")}
            style={{
              minHeight: 60,
              padding: SPACING.lg,
              borderRadius: RADIUS.md,
              borderWidth: 1,
              borderColor: colors.warning,
              backgroundColor: colors.warningSoft,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: SPACING.md,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.md, flex: 1 }}>
              <AlertCircle size={20} color={colors.warning} />
              <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary, flex: 1 }]}>
                {lang === "ms"
                  ? `${dailySummary.needsAttentionCount} item menunggu pengesahan anda`
                  : `${dailySummary.needsAttentionCount} items waiting for your approval`}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>

      {/* Connected Accounts Summary */}
      <View>
        <SectionHeader
          title={`${t.home.connectedAccounts} (${connectedCount}/4)`}
          actionLabel={lang === "ms" ? "Urus" : "Manage"}
          onAction={() => onNavigateTab("profile")}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm }}>
          {accounts.map((acc) => {
            const adapter = PLATFORM_ADAPTERS[acc.platform];
            return (
              <Pressable
                key={acc.platform}
                onPress={() => onNavigateTab("profile")}
                style={{
                  minHeight: 40,
                  paddingHorizontal: SPACING.md,
                  borderRadius: RADIUS.pill,
                  borderWidth: 1,
                  borderColor: acc.connected ? colors.borderStrong : colors.border,
                  backgroundColor: acc.connected ? colors.surface : "transparent",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: SPACING.xs + 2,
                }}
              >
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: acc.connected ? colors.success : colors.textMuted,
                  }}
                />
                <Text
                  style={[
                    TYPOGRAPHY.captionStrong,
                    { color: acc.connected ? colors.textPrimary : colors.textMuted },
                  ]}
                >
                  {adapter.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}
