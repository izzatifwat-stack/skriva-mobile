import React, { useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import {
  CalendarPlus,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Mic,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import { useI18n } from "../i18n/I18nContext";
import { useAppState } from "../context/AppStateContext";
import { RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from "../theme/tokens";
import {
  BottomSheet,
  CapabilityTag,
  Hairline,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  triggerHaptic,
} from "../components/ui";
import {
  getOfficialDeepLink,
  PLATFORM_ADAPTERS,
  PLATFORM_LIST,
} from "../adapters/platformCapabilities";
import { generatePlatformContent, publishToThreads } from "../services/skrivaApi";
import { repurposeIdeaAcrossPlatforms } from "../services/repurposeEngine";
import { PlatformId, ProductItem, RepurposedBundle } from "../types";

export function CreateScreen({ onScheduled }: { onScheduled: () => void }) {
  const { colors } = useTheme();
  const { lang, t } = useI18n();
  const { session, persona, products, accounts, addPost } = useAppState();

  const [platform, setPlatform] = useState<PlatformId>("threads");
  const [idea, setIdea] = useState("");
  const [goal, setGoal] = useState("Soft Sell");
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [productSheetOpen, setProductSheetOpen] = useState(false);
  const [imageUri, setImageUri] = useState<string | undefined>(undefined);
  const [voiceActive, setVoiceActive] = useState(false);

  const [busy, setBusy] = useState(false);
  const [repurposeBusy, setRepurposeBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [draft, setDraft] = useState("");
  const [replies, setReplies] = useState<string[]>([]);
  const [bundle, setBundle] = useState<RepurposedBundle | null>(null);
  const [statusNotice, setStatusNotice] = useState("");

  const quickActions = [
    { id: "today", label: t.create.quickActions.today, goal: "Soft Sell", seed: `Idea segar hari ini untuk ${persona.businessName || "bisnes saya"}` },
    { id: "promo", label: t.create.quickActions.promo, goal: "Hard Sell", seed: `Promosikan ${selectedProduct?.name || persona.productsSummary || "produk utama"} dengan manfaat sebenar` },
    { id: "edu", label: t.create.quickActions.edu, goal: "Edukasi / Tips", seed: `Tip praktikal berguna untuk ${persona.targetAudience || "pelanggan"}` },
    { id: "story", label: t.create.quickActions.story, goal: "Storytelling", seed: `Kisah realiti harian di sebalik ${persona.businessName || "bisnes saya"}` },
    { id: "casual", label: t.create.quickActions.casual, goal: "Personal Sharing", seed: `Perkongsian santai seorang usahawan hari ini` },
    { id: "engage", label: t.create.quickActions.engage, goal: "Soalan Interaktif", seed: `Soalan santai yang mengajak pelanggan berkongsi pandangan` },
    { id: "fromPhoto", label: t.create.quickActions.fromPhoto, goal: "Soft Sell", seed: "" },
    { id: "myIdea", label: t.create.quickActions.myIdea, goal: "Soft Sell", seed: "" },
  ];

  const handlePickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setImageUri(res.assets[0].uri);
      triggerHaptic("light");
    }
  };

  const handleQuickAction = async (item: (typeof quickActions)[number]) => {
    triggerHaptic("light");
    setGoal(item.goal);
    if (item.id === "fromPhoto") {
      await handlePickImage();
      return;
    }
    if (item.seed) {
      setIdea(item.seed);
      await runGenerate(item.seed, item.goal);
    }
  };

  const runGenerate = async (overrideIdea?: string, overrideGoal?: string) => {
    const activeIdea = (overrideIdea ?? idea).trim() || `Idea content hari ini untuk ${persona.businessName || "bisnes anda"}`;
    const activeGoal = overrideGoal ?? goal;
    if (!session) return;
    setBusy(true);
    setBundle(null);
    setStatusNotice("");
    try {
      const res = await generatePlatformContent({
        email: session.email,
        token: session.token,
        platform,
        idea: activeIdea,
        goal: activeGoal,
        persona,
        product: selectedProduct,
        language: lang,
      });
      setDraft(res.text);
      setReplies(res.replies || []);
      triggerHaptic("success");
    } catch (err: any) {
      Alert.alert("Skriva", err?.message || "Gagal menjana content. Cuba semula.");
    } finally {
      setBusy(false);
    }
  };

  const runRepurpose = async () => {
    const activeIdea = idea.trim() || `Perkongsian berguna untuk ${persona.targetAudience || "pelanggan"} tentang ${selectedProduct?.name || persona.productsSummary || "bisnes saya"}`;
    if (!session) return;
    setRepurposeBusy(true);
    setStatusNotice("");
    try {
      const res = await repurposeIdeaAcrossPlatforms({
        email: session.email,
        token: session.token,
        idea: activeIdea,
        goal,
        persona,
        product: selectedProduct,
        language: lang,
      });
      setBundle(res);
      setDraft(res.threads.main);
      setReplies(res.threads.replies);
      triggerHaptic("success");
    } catch (err: any) {
      Alert.alert("Skriva", err?.message || "Gagal menjana olahan 4 platform.");
    } finally {
      setRepurposeBusy(false);
    }
  };

  const handleSchedule = async () => {
    if (!draft.trim()) return;
    const nextSlot = new Date(Date.now() + 2 * 3600_000).toISOString();
    await addPost({
      id: `post_${Date.now()}`,
      platform,
      content: draft.trim(),
      replies: replies.length ? replies : undefined,
      mediaUri: imageUri,
      scheduledAt: nextSlot,
      status: "scheduled",
      source: "local",
    });
    triggerHaptic("success");
    setStatusNotice(lang === "ms" ? "Dijadualkan ke kalendar anda." : "Added to your schedule.");
    onScheduled();
  };

  const handlePublishOrAssist = async () => {
    if (!draft.trim() || !session) return;
    const adapter = PLATFORM_ADAPTERS[platform];
    const acc = accounts.find((a) => a.platform === platform);

    if (platform === "threads" && acc?.connected && adapter.autoPost === "auto") {
      setPublishing(true);
      try {
        const pub = await publishToThreads({
          email: session.email,
          token: session.token,
          text: draft.trim(),
          replies,
        });
        await addPost({
          id: pub.id || `pub_${Date.now()}`,
          platform: "threads",
          content: draft.trim(),
          replies,
          scheduledAt: new Date().toISOString(),
          status: "published",
          permalink: pub.permalink,
          source: "server",
        });
        triggerHaptic("success");
        setStatusNotice(lang === "ms" ? "Berjaya diterbitkan ke Threads." : "Published to Threads.");
      } catch (err: any) {
        Alert.alert("Skriva", err?.message || "Gagal menerbitkan terus. Anda boleh salin & siar secara manual.");
      } finally {
        setPublishing(false);
      }
      return;
    }

    // Transparent user-assisted workflow for unconnected or API-restricted platforms
    await Clipboard.setStringAsync(draft.trim());
    triggerHaptic("success");
    setStatusNotice(
      lang === "ms"
        ? `Teks disalin. Membuka ${adapter.name}...`
        : `Copied to clipboard. Opening ${adapter.name}...`
    );
    Linking.openURL(getOfficialDeepLink(platform)).catch(() => {});
  };

  const activeAdapter = PLATFORM_ADAPTERS[platform];
  const activeAccount = accounts.find((a) => a.platform === platform);
  const canDirectPublish = platform === "threads" && Boolean(activeAccount?.connected);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        paddingHorizontal: SPACING.xl,
        paddingTop: SPACING.xl,
        paddingBottom: SPACING.huge,
        gap: SPACING.xxl,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ gap: SPACING.xs }}>
        <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>{t.create.title}</Text>
        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>{t.create.subtitle}</Text>
      </View>

      {/* Platform Selector */}
      <View style={{ flexDirection: "row", gap: SPACING.sm }}>
        {PLATFORM_LIST.map((pid) => {
          const active = platform === pid;
          return (
            <Pressable
              key={pid}
              onPress={() => {
                triggerHaptic("light");
                setPlatform(pid);
                if (bundle) {
                  if (pid === "threads") {
                    setDraft(bundle.threads.main);
                    setReplies(bundle.threads.replies);
                  } else if (pid === "facebook") {
                    setDraft(bundle.facebook);
                    setReplies([]);
                  } else if (pid === "instagram") {
                    setDraft(`${bundle.instagram.caption}\n\n${bundle.instagram.carouselSlides.join("\n")}`);
                    setReplies([]);
                  } else {
                    setDraft(`${bundle.tiktok.script}\n\nCadangan Rakaman:\n${bundle.tiktok.shotList.join("\n")}`);
                    setReplies([]);
                  }
                }
              }}
              style={{
                flex: 1,
                minHeight: 42,
                borderRadius: RADIUS.md,
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.borderStrong,
                backgroundColor: active ? colors.accentSoft : colors.surface,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={[
                  TYPOGRAPHY.captionStrong,
                  { color: active ? colors.accent : colors.textSecondary },
                ]}
              >
                {PLATFORM_ADAPTERS[pid].name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Quick Actions (No Prompts Needed) */}
      <View>
        <SectionHeader title={lang === "ms" ? "Tindakan Pantas" : "Quick Actions"} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm }}>
          {quickActions.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => handleQuickAction(item)}
              style={{
                minHeight: 40,
                paddingHorizontal: SPACING.md,
                borderRadius: RADIUS.pill,
                borderWidth: 1,
                borderColor: colors.borderStrong,
                backgroundColor: colors.surface,
                justifyContent: "center",
              }}
            >
              <Text style={[TYPOGRAPHY.captionStrong, { color: colors.textPrimary }]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Short Idea + Product + Media Bar */}
      <View style={{ gap: SPACING.md }}>
        <TextInput
          value={idea}
          onChangeText={setIdea}
          placeholder={t.create.ideaPlaceholder}
          placeholderTextColor={colors.textMuted}
          multiline
          style={{
            minHeight: 100,
            borderRadius: RADIUS.lg,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            backgroundColor: colors.surface,
            color: colors.textPrimary,
            padding: SPACING.lg,
            fontSize: 15,
            textAlignVertical: "top",
          }}
        />

        <View style={{ flexDirection: "row", gap: SPACING.sm, flexWrap: "wrap" }}>
          <Pressable
            onPress={() => setProductSheetOpen(true)}
            style={{
              minHeight: 40,
              paddingHorizontal: SPACING.md,
              borderRadius: RADIUS.pill,
              borderWidth: 1,
              borderColor: selectedProduct ? colors.accent : colors.borderStrong,
              backgroundColor: selectedProduct ? colors.accentSoft : "transparent",
              justifyContent: "center",
            }}
          >
            <Text
              style={[
                TYPOGRAPHY.captionStrong,
                { color: selectedProduct ? colors.accent : colors.textSecondary },
              ]}
            >
              {selectedProduct ? selectedProduct.name : t.create.selectProduct}
            </Text>
          </Pressable>

          <Pressable
            onPress={handlePickImage}
            style={{
              minHeight: 40,
              paddingHorizontal: SPACING.md,
              borderRadius: RADIUS.pill,
              borderWidth: 1,
              borderColor: imageUri ? colors.accent : colors.borderStrong,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <ImageIcon size={15} color={imageUri ? colors.accent : colors.textSecondary} />
            <Text style={[TYPOGRAPHY.captionStrong, { color: imageUri ? colors.accent : colors.textSecondary }]}>
              {t.create.addPhoto}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerHaptic("light");
              setVoiceActive((v) => !v);
              if (!voiceActive) {
                setStatusNotice(
                  lang === "ms"
                    ? "Gunakan kekunci mikrofon papan kekunci telefon anda untuk imlak suara pantas."
                    : "Use your phone keyboard microphone for instant voice dictation."
                );
              }
            }}
            style={{
              minHeight: 40,
              paddingHorizontal: SPACING.md,
              borderRadius: RADIUS.pill,
              borderWidth: 1,
              borderColor: voiceActive ? colors.accent : colors.borderStrong,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Mic size={15} color={voiceActive ? colors.accent : colors.textSecondary} />
            <Text style={[TYPOGRAPHY.captionStrong, { color: voiceActive ? colors.accent : colors.textSecondary }]}>
              {t.create.voiceNote}
            </Text>
          </Pressable>
        </View>

        {imageUri ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.md }}>
            <Image source={{ uri: imageUri }} style={{ width: 64, height: 64, borderRadius: RADIUS.md }} />
            <Pressable onPress={() => setImageUri(undefined)}>
              <Text style={[TYPOGRAPHY.captionStrong, { color: colors.danger }]}>
                {lang === "ms" ? "Buang gambar" : "Remove photo"}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={{ flexDirection: "row", gap: SPACING.md }}>
          <PrimaryButton
            label={busy ? t.create.generating : t.create.generateBtn}
            onPress={() => runGenerate()}
            loading={busy}
            icon={<Sparkles size={17} color={colors.accentText} />}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            label={repurposeBusy ? "..." : t.create.repurposeBtn}
            onPress={runRepurpose}
            disabled={busy || repurposeBusy}
            icon={<Layers size={16} color={colors.textPrimary} />}
          />
        </View>
      </View>

      {statusNotice ? (
        <View
          style={{
            padding: SPACING.md,
            borderRadius: RADIUS.md,
            backgroundColor: colors.accentSoft,
          }}
        >
          <Text style={[TYPOGRAPHY.captionStrong, { color: colors.accent }]}>{statusNotice}</Text>
        </View>
      ) : null}

      {/* Editable Generated Output */}
      {draft ? (
        <View
          style={{
            padding: SPACING.xl,
            borderRadius: RADIUS.lg,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            backgroundColor: colors.surface,
            gap: SPACING.md,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={[TYPOGRAPHY.micro, { color: colors.accent, textTransform: "uppercase" }]}>
              {activeAdapter.name} · {draft.length}/{activeAdapter.maxChars}
            </Text>
            <CapabilityTag
              support={canDirectPublish ? "auto" : "assisted"}
              label={canDirectPublish ? t.common.autoLabel : t.common.assistedLabel}
            />
          </View>

          <TextInput
            value={draft}
            onChangeText={setDraft}
            multiline
            style={{
              color: colors.textPrimary,
              fontSize: 15,
              lineHeight: 23,
              minHeight: 140,
              textAlignVertical: "top",
            }}
          />

          {platform === "tiktok" && (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
              {lang === "ms"
                ? "Nota jujur: Skriva menyediakan konsep, hook, skrip & senarai rakaman. Rakaman video sebenar dibuat pada telefon anda."
                : "Honest note: Skriva generates the hook, script & shot list. Actual video recording happens on your device."}
            </Text>
          )}

          <Hairline />

          <View style={{ flexDirection: "row", gap: SPACING.sm, flexWrap: "wrap" }}>
            <SecondaryButton
              label={t.create.regenerate}
              onPress={() => runGenerate()}
              disabled={busy}
              icon={<RefreshCw size={15} color={colors.textPrimary} />}
            />
            <SecondaryButton
              label={t.create.schedule}
              onPress={handleSchedule}
              icon={<CalendarPlus size={15} color={colors.textPrimary} />}
            />
          </View>

          <PrimaryButton
            label={canDirectPublish ? t.create.publishNow : t.create.copyAndOpen}
            onPress={handlePublishOrAssist}
            loading={publishing}
            icon={
              canDirectPublish ? (
                <Send size={16} color={colors.accentText} />
              ) : (
                <ExternalLink size={16} color={colors.accentText} />
              )
            }
          />
        </View>
      ) : null}

      {/* Product Selector Bottom Sheet */}
      <BottomSheet
        visible={productSheetOpen}
        title={t.create.selectProduct}
        onClose={() => setProductSheetOpen(false)}
      >
        <Pressable
          onPress={() => {
            setSelectedProduct(null);
            setProductSheetOpen(false);
          }}
          style={{
            minHeight: TOUCH_TARGET,
            justifyContent: "center",
            paddingHorizontal: SPACING.md,
            borderRadius: RADIUS.md,
            backgroundColor: !selectedProduct ? colors.accentSoft : "transparent",
          }}
        >
          <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>
            {t.create.noProduct}
          </Text>
        </Pressable>
        {products.map((prod) => (
          <Pressable
            key={prod.id}
            onPress={() => {
              setSelectedProduct(prod);
              setProductSheetOpen(false);
            }}
            style={{
              padding: SPACING.md,
              borderRadius: RADIUS.md,
              borderWidth: 1,
              borderColor: selectedProduct?.id === prod.id ? colors.accent : colors.border,
              backgroundColor: colors.surface,
              gap: 2,
            }}
          >
            <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>{prod.name}</Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
              {prod.price ? `${prod.price} · ` : ""}
              {prod.description}
            </Text>
          </Pressable>
        ))}
        {products.length === 0 && (
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
            {lang === "ms"
              ? "Tambah produk anda di tab Profil → Pustaka Produk untuk janaan lebih tepat."
              : "Add products under Profile → Product Library for sharper promotional posts."}
          </Text>
        )}
      </BottomSheet>
    </ScrollView>
  );
}
