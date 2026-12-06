import React from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import { X } from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import { RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from "../theme/tokens";
import { CapabilitySupport } from "../types";

export function triggerHaptic(kind: "light" | "medium" | "success" = "light") {
  if (Platform.OS === "web") return;
  try {
    if (kind === "success") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else if (kind === "medium") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  } catch {
    // Haptics optional on simulators
  }
}

export function SkrivaLogo({ size = 28, showWordmark = true }: { size?: number; showWordmark?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.sm }}>
      <Image
        source={require("../../assets/logoskriva-mark.png")}
        style={{ width: size, height: size, borderRadius: size * 0.22 }}
        resizeMode="contain"
        accessibilityLabel="Skriva Logo"
      />
      {showWordmark && (
        <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary, letterSpacing: -0.5 }]}>
          Skriva
        </Text>
      )}
    </View>
  );
}

export function Hairline({ style }: { style?: ViewStyle }) {
  const { colors } = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }, style]} />;
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={() => {
        if (isDisabled) return;
        triggerHaptic("medium");
        onPress();
      }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        {
          minHeight: TOUCH_TARGET,
          borderRadius: RADIUS.md,
          backgroundColor: colors.accent,
          paddingHorizontal: SPACING.xl,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: SPACING.sm,
          opacity: isDisabled ? 0.5 : pressed ? 0.86 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.accentText} />
      ) : (
        <>
          {icon}
          <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.accentText }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled = false,
  danger = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        triggerHaptic("light");
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        {
          minHeight: TOUCH_TARGET,
          borderRadius: RADIUS.md,
          borderWidth: 1,
          borderColor: danger ? colors.danger : colors.borderStrong,
          backgroundColor: danger ? colors.dangerSoft : "transparent",
          paddingHorizontal: SPACING.lg,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: SPACING.sm,
          opacity: disabled ? 0.45 : pressed ? 0.78 : 1,
        },
        style,
      ]}
    >
      {icon}
      <Text
        style={[
          TYPOGRAPHY.bodyStrong,
          { color: danger ? colors.danger : colors.textPrimary, fontSize: 14 },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function SurfaceField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  secureTextEntry = false,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (val: string) => void;
  placeholder?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "phone-pad" | "numeric";
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: SPACING.xs }}>
      <Text style={[TYPOGRAPHY.captionStrong, { color: colors.textSecondary }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
        style={{
          minHeight: multiline ? 96 : TOUCH_TARGET,
          borderRadius: RADIUS.md,
          borderWidth: 1,
          borderColor: colors.borderStrong,
          backgroundColor: colors.surfaceSubtle,
          color: colors.textPrimary,
          paddingHorizontal: SPACING.lg,
          paddingVertical: multiline ? SPACING.md : 0,
          fontSize: 15,
          textAlignVertical: multiline ? "top" : "center",
        }}
      />
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING.md,
      }}
    >
      <Text style={[TYPOGRAPHY.micro, { color: colors.textMuted, textTransform: "uppercase" }]}>
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={[TYPOGRAPHY.captionStrong, { color: colors.accent }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function CapabilityTag({
  support,
  label,
}: {
  support: CapabilitySupport;
  label: string;
}) {
  const { colors } = useTheme();
  const bg =
    support === "auto"
      ? colors.successSoft
      : support === "assisted"
        ? colors.accentSoft
        : colors.surfaceSubtle;
  const fg =
    support === "auto"
      ? colors.success
      : support === "assisted"
        ? colors.accent
        : colors.textMuted;

  return (
    <View
      style={{
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
        borderRadius: RADIUS.pill,
        backgroundColor: bg,
        alignSelf: "flex-start",
      }}
    >
      <Text style={[TYPOGRAPHY.micro, { color: fg, fontSize: 11 }]}>{label}</Text>
    </View>
  );
}

export function BottomSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.scrim, justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: colors.bgElevated,
            borderTopLeftRadius: RADIUS.xl,
            borderTopRightRadius: RADIUS.xl,
            borderTopWidth: 1,
            borderColor: colors.border,
            maxHeight: "88%",
            paddingTop: SPACING.sm,
          }}
        >
          <View
            style={{
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: colors.borderStrong,
              alignSelf: "center",
              marginBottom: SPACING.md,
            }}
          />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: SPACING.xl,
              paddingBottom: SPACING.md,
            }}
          >
            <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>{title}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: colors.surfaceSubtle,
                alignItems: "center",
                justifyContent: "center",
              }}
              accessibilityLabel="Tutup"
            >
              <X size={18} color={colors.textPrimary} />
            </Pressable>
          </View>
          <Hairline />
          <ScrollView
            contentContainerStyle={{
              padding: SPACING.xl,
              paddingBottom: SPACING.huge,
              gap: SPACING.lg,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        paddingVertical: SPACING.xxxl,
        paddingHorizontal: SPACING.xl,
        alignItems: "center",
        gap: SPACING.sm,
      }}
    >
      <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary, textAlign: "center" }]}>
        {title}
      </Text>
      <Text
        style={[
          TYPOGRAPHY.caption,
          { color: colors.textMuted, textAlign: "center", maxWidth: 280 },
        ]}
      >
        {body}
      </Text>
      {actionLabel && onAction ? (
        <View style={{ marginTop: SPACING.md }}>
          <SecondaryButton label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}
