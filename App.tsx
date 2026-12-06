import React, { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { CalendarDays, Home, Inbox, Plus, User } from "lucide-react-native";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";
import { I18nProvider, useI18n } from "./src/i18n/I18nContext";
import { AppStateProvider, useAppState } from "./src/context/AppStateContext";
import { OnboardingScreen } from "./src/screens/OnboardingScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { ScheduleScreen } from "./src/screens/ScheduleScreen";
import { CreateScreen } from "./src/screens/CreateScreen";
import { InboxScreen } from "./src/screens/InboxScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { RADIUS, SPACING, TYPOGRAPHY } from "./src/theme/tokens";
import { triggerHaptic } from "./src/components/ui";
import { MainTabId } from "./src/types";

function SkrivaShell() {
  const { mode, colors } = useTheme();
  const { t } = useI18n();
  const { booting, session, onboarded } = useAppState();
  const [activeTab, setActiveTab] = useState<MainTabId>("home");
  const [profileSheet, setProfileSheet] = useState<null | "autopilot">(null);

  if (booting) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <StatusBar style={mode === "dark" ? "light" : "dark"} />
        <ActivityIndicator color={colors.accent} />
      </SafeAreaView>
    );
  }

  if (!session || !onboarded) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <StatusBar style={mode === "dark" ? "light" : "dark"} />
        <OnboardingScreen />
      </SafeAreaView>
    );
  }

  const tabs: { id: MainTabId; label: string; isCreate?: boolean }[] = [
    { id: "home", label: t.tabs.home },
    { id: "schedule", label: t.tabs.schedule },
    { id: "create", label: t.tabs.create, isCreate: true },
    { id: "inbox", label: t.tabs.inbox },
    { id: "profile", label: t.tabs.profile },
  ];

  const renderIcon = (id: MainTabId, active: boolean) => {
    const color = id === "create" ? colors.accentText : active ? colors.textPrimary : colors.textMuted;
    switch (id) {
      case "home":
        return <Home size={21} color={color} strokeWidth={active ? 2.2 : 1.75} />;
      case "schedule":
        return <CalendarDays size={21} color={color} strokeWidth={active ? 2.2 : 1.75} />;
      case "create":
        return <Plus size={22} color={color} strokeWidth={2.5} />;
      case "inbox":
        return <Inbox size={21} color={color} strokeWidth={active ? 2.2 : 1.75} />;
      case "profile":
        return <User size={21} color={color} strokeWidth={active ? 2.2 : 1.75} />;
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={["top", "left", "right"]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />

      <View style={{ flex: 1 }}>
        {activeTab === "home" && (
          <HomeScreen
            onNavigateTab={setActiveTab}
            onOpenAutopilot={() => {
              setProfileSheet("autopilot");
              setActiveTab("profile");
            }}
          />
        )}
        {activeTab === "schedule" && (
          <ScheduleScreen onCreatePress={() => setActiveTab("create")} />
        )}
        {activeTab === "create" && (
          <CreateScreen onScheduled={() => setActiveTab("schedule")} />
        )}
        {activeTab === "inbox" && <InboxScreen />}
        {activeTab === "profile" && (
          <ProfileScreen
            initialSheet={profileSheet}
            onClearInitialSheet={() => setProfileSheet(null)}
          />
        )}
      </View>

      {/* Strict 5-Item Bottom Navigation Bar (Create = Central Primary Action) */}
      <SafeAreaView
        edges={["bottom"]}
        style={{
          backgroundColor: colors.tabBarBg,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-around",
            paddingTop: SPACING.sm,
            paddingBottom: SPACING.xs,
            paddingHorizontal: SPACING.sm,
          }}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            if (tab.isCreate) {
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    triggerHaptic("medium");
                    setActiveTab("create");
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={tab.label}
                  style={{
                    minWidth: 54,
                    minHeight: 44,
                    paddingHorizontal: SPACING.lg,
                    borderRadius: RADIUS.pill,
                    backgroundColor: colors.accent,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {renderIcon("create", active)}
                </Pressable>
              );
            }
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  triggerHaptic("light");
                  setActiveTab(tab.id);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={{
                  minWidth: 56,
                  minHeight: 48,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                }}
              >
                {renderIcon(tab.id, active)}
                <Text
                  style={[
                    TYPOGRAPHY.micro,
                    {
                      fontSize: 10.5,
                      color: active ? colors.textPrimary : colors.textMuted,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <AppStateProvider>
            <SkrivaShell />
          </AppStateProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
