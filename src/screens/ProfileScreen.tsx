import React, { useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as ImagePicker from "expo-image-picker";
import {
  ChevronRight,
  CreditCard,
  Globe,
  Link2,
  LogOut,
  Moon,
  Package,
  Plus,
  SlidersHorizontal,
  Sun,
  Trash2,
  UserCheck,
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
  SurfaceField,
  triggerHaptic,
} from "../components/ui";
import {
  COMMERCIAL_PLANS,
  getOAuthStartUrl,
  PLATFORM_ADAPTERS,
  PLATFORM_LIST,
} from "../adapters/platformCapabilities";
import { API_BASE_URL, createCheckoutUrl } from "../services/skrivaApi";
import { PlatformId, ProductItem } from "../types";

type ActiveSheet = null | "autopilot" | "persona" | "products" | "accounts" | "subscription";

export function ProfileScreen({
  initialSheet = null,
  onClearInitialSheet,
}: {
  initialSheet?: ActiveSheet;
  onClearInitialSheet?: () => void;
}) {
  const { mode, colors, toggleTheme } = useTheme();
  const { lang, t, toggleLang } = useI18n();
  const {
    session,
    accounts,
    persona,
    products,
    autopilot,
    updatePersona,
    resetPersonaData,
    upsertProduct,
    deleteProduct,
    updateAutopilot,
    toggleEmergencyPause,
    togglePlatformPause,
    disconnectAccount,
    refreshLiveStatus,
    signOut,
  } = useAppState();

  const [sheet, setSheet] = useState<ActiveSheet>(initialSheet);

  React.useEffect(() => {
    if (initialSheet) {
      setSheet(initialSheet);
      onClearInitialSheet?.();
    }
  }, [initialSheet, onClearInitialSheet]);

  // Persona edit drafts
  const [pName, setPName] = useState(persona.businessName);
  const [pIndustry, setPIndustry] = useState(persona.industry);
  const [pProducts, setPProducts] = useState(persona.productsSummary);
  const [pAudience, setPAudience] = useState(persona.targetAudience);
  const [pClaims, setPClaims] = useState(persona.approvedClaims);
  const [pAvoid, setPAvoid] = useState(persona.topicsToAvoid);
  const [pCta, setPCta] = useState(persona.preferredCta);

  // Product Library form
  const [prodName, setProdName] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodBenefits, setProdBenefits] = useState("");
  const [prodLink, setProdLink] = useState("");
  const [prodImage, setProdImage] = useState<string | undefined>(undefined);

  const openPersonaSheet = () => {
    setPName(persona.businessName);
    setPIndustry(persona.industry);
    setPProducts(persona.productsSummary);
    setPAudience(persona.targetAudience);
    setPClaims(persona.approvedClaims);
    setPAvoid(persona.topicsToAvoid);
    setPCta(persona.preferredCta);
    setSheet("persona");
  };

  const handleSavePersona = async () => {
    await updatePersona({
      businessName: pName.trim(),
      industry: pIndustry.trim(),
      productsSummary: pProducts.trim(),
      targetAudience: pAudience.trim(),
      approvedClaims: pClaims.trim(),
      topicsToAvoid: pAvoid.trim(),
      preferredCta: pCta.trim(),
    });
    triggerHaptic("success");
    setSheet(null);
  };

  const handleAddProduct = async () => {
    if (!prodName.trim()) {
      Alert.alert("Skriva", lang === "ms" ? "Masukkan nama produk dahulu." : "Enter a product name first.");
      return;
    }
    const item: ProductItem = {
      id: `prod_${Date.now()}`,
      name: prodName.trim(),
      description: prodDesc.trim(),
      price: prodPrice.trim(),
      targetAudience: persona.targetAudience,
      approvedBenefits: prodBenefits.trim(),
      faq: "",
      purchaseLink: prodLink.trim(),
      imageUri: prodImage,
      createdAt: new Date().toISOString(),
    };
    await upsertProduct(item);
    setProdName("");
    setProdDesc("");
    setProdPrice("");
    setProdBenefits("");
    setProdLink("");
    setProdImage(undefined);
    triggerHaptic("success");
  };

  const handlePickProductPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setProdImage(res.assets[0].uri);
    }
  };

  const handleConnectOAuth = async (platform: PlatformId) => {
    if (!session) return;
    await WebBrowser.openBrowserAsync(getOAuthStartUrl(API_BASE_URL, platform, session.email));
    await refreshLiveStatus();
  };

  const handleUpgradePlan = async (planId: "starter" | "autopilot" | "business") => {
    if (!session) return;
    const checkoutUrl = await createCheckoutUrl({
      email: session.email,
      planId,
      token: session.token,
    });
    if (checkoutUrl) {
      await WebBrowser.openBrowserAsync(checkoutUrl);
      await refreshLiveStatus();
    } else {
      Alert.alert(
        "Skriva",
        lang === "ms"
          ? "Pelan sedang disediakan. Sila hubungi admin@skriva.my atau urus di dashboard.skriva.my."
          : "Checkout is being prepared. Manage anytime via dashboard.skriva.my."
      );
    }
  };

  const menuRows: {
    id: ActiveSheet;
    icon: React.ReactNode;
    title: string;
    subtitle: string;
  }[] = [
    {
      id: "autopilot",
      icon: <SlidersHorizontal size={18} color={colors.accent} />,
      title: t.profile.autopilotCenter,
      subtitle: autopilot.emergencyPaused
        ? lang === "ms"
          ? "Jeda kecemasan aktif"
          : "Emergency pause active"
        : autopilot.globalActive
          ? lang === "ms"
            ? `Aktif · ${autopilot.postsPerDay} siaran/hari`
            : `Active · ${autopilot.postsPerDay} posts/day`
          : lang === "ms"
            ? "Dijeda"
            : "Paused",
    },
    {
      id: "persona",
      icon: <UserCheck size={18} color={colors.textPrimary} />,
      title: t.profile.businessPersona,
      subtitle: persona.businessName || (lang === "ms" ? "Tetapkan suara bisnes" : "Configure brand voice"),
    },
    {
      id: "products",
      icon: <Package size={18} color={colors.textPrimary} />,
      title: t.profile.productLibrary,
      subtitle:
        lang === "ms"
          ? `${products.length} produk disimpan`
          : `${products.length} products saved`,
    },
    {
      id: "accounts",
      icon: <Link2 size={18} color={colors.textPrimary} />,
      title: t.profile.connectedAccounts,
      subtitle: `${accounts.filter((a) => a.connected).length}/4 ${t.common.connected.toLowerCase()}`,
    },
    {
      id: "subscription",
      icon: <CreditCard size={18} color={colors.textPrimary} />,
      title: t.profile.subscription,
      subtitle: `${(session?.plan || "trial").toUpperCase()} · ${session?.credits ?? 0} kredit`,
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: SPACING.xl,
          paddingTop: SPACING.xl,
          paddingBottom: SPACING.huge,
          gap: SPACING.xxl,
        }}
      >
        {/* User Identity Header */}
        <View style={{ gap: 4 }}>
          <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>
            {persona.businessName || session?.name || t.profile.title}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>{session?.email}</Text>
        </View>

        {/* Contextual Settings List (Clean Editorial Lines — No Nested Box Clutter) */}
        <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
          {menuRows.map((row) => (
            <View key={row.id}>
              <Pressable
                onPress={() => {
                  triggerHaptic("light");
                  if (row.id === "persona") openPersonaSheet();
                  else setSheet(row.id);
                }}
                style={{
                  minHeight: 68,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: SPACING.md,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.md, flex: 1 }}>
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: RADIUS.md,
                      backgroundColor: colors.surfaceSubtle,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {row.icon}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>
                      {row.title}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                      {row.subtitle}
                    </Text>
                  </View>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </Pressable>
              <Hairline />
            </View>
          ))}
        </View>

        {/* Appearance & Language */}
        <View>
          <SectionHeader title={lang === "ms" ? "Keutamaan Aplikasi" : "App Preferences"} />
          <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
            <Pressable
              onPress={() => {
                triggerHaptic("light");
                toggleTheme();
              }}
              style={{
                minHeight: TOUCH_TARGET + 8,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.md }}>
                {mode === "dark" ? <Moon size={18} color={colors.textSecondary} /> : <Sun size={18} color={colors.textSecondary} />}
                <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>{t.profile.appearance}</Text>
              </View>
              <Text style={[TYPOGRAPHY.captionStrong, { color: colors.accent }]}>
                {mode === "dark" ? (lang === "ms" ? "Mod Gelap" : "Dark") : lang === "ms" ? "Mod Cerah" : "Light"}
              </Text>
            </Pressable>
            <Hairline />
            <Pressable
              onPress={() => {
                triggerHaptic("light");
                toggleLang();
              }}
              style={{
                minHeight: TOUCH_TARGET + 8,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.md }}>
                <Globe size={18} color={colors.textSecondary} />
                <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>{t.profile.language}</Text>
              </View>
              <Text style={[TYPOGRAPHY.captionStrong, { color: colors.accent }]}>
                {lang === "ms" ? "Bahasa Melayu" : "English"}
              </Text>
            </Pressable>
            <Hairline />
          </View>
        </View>

        <SecondaryButton
          label={t.profile.signOut}
          onPress={signOut}
          danger
          icon={<LogOut size={16} color={colors.danger} />}
        />
      </ScrollView>

      {/* SHEET 1: AUTOPILOT CENTER */}
      <BottomSheet
        visible={sheet === "autopilot"}
        title={t.profile.autopilotCenter}
        onClose={() => setSheet(null)}
      >
        <SecondaryButton
          label={autopilot.emergencyPaused ? t.home.resumeBtn : t.home.emergencyPauseBtn}
          onPress={toggleEmergencyPause}
          danger={!autopilot.emergencyPaused}
        />

        {(
          [
            {
              key: "autoContent",
              title: "Auto Content",
              desc: lang === "ms" ? "Sediakan draf content baharu setiap hari" : "Prepare fresh content drafts daily",
              support: "auto" as const,
            },
            {
              key: "autoSchedule",
              title: "Auto Schedule",
              desc: lang === "ms" ? "Susun waktu siaran terbaik di pelayan Skriva" : "Assign optimal server-side posting slots",
              support: "auto" as const,
            },
            {
              key: "autoPost",
              title: "Auto Post",
              desc: lang === "ms" ? "Siar automatik pada akaun rasmi yang disokong (Threads & FB Page)" : "Publish automatically on supported API accounts",
              support: "auto" as const,
            },
            {
              key: "autoReply",
              title: "Auto Reply",
              desc: lang === "ms" ? "Balas komen biasa secara kontekstual (topik sensitif tetap rujuk anda)" : "Reply contextually to comments (sensitive topics escalate to you)",
              support: "auto" as const,
            },
            {
              key: "smartEngagement",
              title: "Smart Engagement",
              desc: lang === "ms" ? "Mod Bantuan 1-Tap: draf komen untuk post awam + buka terus di app rasmi" : "1-Tap Assisted: drafts thoughtful public comments + opens official app",
              support: "assisted" as const,
            },
            {
              key: "smartDiscover",
              title: "Smart Discover",
              desc: lang === "ms" ? "Cadangkan komuniti & akaun relevan untuk dinilai sendiri" : "Suggest relevant niche accounts for you to review",
              support: "assisted" as const,
            },
          ] as const
        ).map((item) => (
          <View key={item.key}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: SPACING.md,
                paddingVertical: SPACING.xs,
              }}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.sm }}>
                  <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>{item.title}</Text>
                  <CapabilityTag
                    support={item.support}
                    label={item.support === "auto" ? t.common.autoLabel : t.common.assistedLabel}
                  />
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>{item.desc}</Text>
              </View>
              <Switch
                value={Boolean(autopilot[item.key])}
                onValueChange={(val) => updateAutopilot({ [item.key]: val })}
                trackColor={{ false: colors.borderStrong, true: colors.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
            <Hairline style={{ marginTop: SPACING.md }} />
          </View>
        ))}

        {/* Quiet Hours & Platform Pause */}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>
              {lang === "ms" ? "Waktu Senyap (11 mlm – 7 pg)" : "Quiet Hours (11 PM – 7 AM)"}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
              {lang === "ms" ? "Tiada siaran keluar waktu malam" : "Pause publishing overnight"}
            </Text>
          </View>
          <Switch
            value={autopilot.quietHoursEnabled}
            onValueChange={(val) => updateAutopilot({ quietHoursEnabled: val })}
            trackColor={{ false: colors.borderStrong, true: colors.accent }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={{ gap: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.captionStrong, { color: colors.textSecondary }]}>
            {lang === "ms" ? "Jeda Mengikut Platform" : "Pause Individual Platforms"}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm }}>
            {PLATFORM_LIST.map((pid) => {
              const paused = autopilot.platformPaused[pid];
              return (
                <Pressable
                  key={pid}
                  onPress={() => togglePlatformPause(pid)}
                  style={{
                    minHeight: 38,
                    paddingHorizontal: SPACING.md,
                    borderRadius: RADIUS.pill,
                    borderWidth: 1,
                    borderColor: paused ? colors.warning : colors.borderStrong,
                    backgroundColor: paused ? colors.warningSoft : "transparent",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.captionStrong,
                      { color: paused ? colors.warning : colors.textPrimary },
                    ]}
                  >
                    {PLATFORM_ADAPTERS[pid].name} {paused ? "· Dijeda" : "· Aktif"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </BottomSheet>

      {/* SHEET 2: SMART PERSONA & BUSINESS MEMORY */}
      <BottomSheet
        visible={sheet === "persona"}
        title={t.profile.businessPersona}
        onClose={() => setSheet(null)}
      >
        <SurfaceField label={lang === "ms" ? "Nama Bisnes" : "Business Name"} value={pName} onChangeText={setPName} />
        <SurfaceField label={lang === "ms" ? "Industri" : "Industry"} value={pIndustry} onChangeText={setPIndustry} />
        <SurfaceField label={lang === "ms" ? "Ringkasan Produk / Servis" : "Products / Services"} value={pProducts} onChangeText={setPProducts} multiline />
        <SurfaceField label={lang === "ms" ? "Sasaran Audiens" : "Target Audience"} value={pAudience} onChangeText={setPAudience} />
        <SurfaceField label={lang === "ms" ? "Kelebihan Sah (Approved Claims)" : "Approved Product Claims"} value={pClaims} onChangeText={setPClaims} multiline />
        <SurfaceField label={lang === "ms" ? "Topik Perlu Dielakkan" : "Topics to Avoid"} value={pAvoid} onChangeText={setPAvoid} />
        <SurfaceField label={lang === "ms" ? "CTA Pilihan" : "Preferred CTA"} value={pCta} onChangeText={setPCta} />
        <PrimaryButton label={t.common.save} onPress={handleSavePersona} />
        <SecondaryButton
          label={t.profile.resetPersona}
          onPress={() => {
            resetPersonaData();
            setSheet(null);
          }}
          danger
        />
      </BottomSheet>

      {/* SHEET 3: PRODUCT LIBRARY */}
      <BottomSheet
        visible={sheet === "products"}
        title={t.profile.productLibrary}
        onClose={() => setSheet(null)}
      >
        <SurfaceField label={lang === "ms" ? "Nama Produk *" : "Product Name *"} value={prodName} onChangeText={setProdName} placeholder="Cth: Brownies Premium 7-inci" />
        <SurfaceField label={lang === "ms" ? "Harga" : "Price"} value={prodPrice} onChangeText={setProdPrice} placeholder="RM45" />
        <SurfaceField label={lang === "ms" ? "Penerangan Ringkas" : "Short Description"} value={prodDesc} onChangeText={setProdDesc} multiline />
        <SurfaceField label={lang === "ms" ? "Manfaat Sah" : "Approved Benefits"} value={prodBenefits} onChangeText={setProdBenefits} />
        <SurfaceField label={lang === "ms" ? "Pautan Belian / WhatsApp" : "Purchase or WhatsApp Link"} value={prodLink} onChangeText={setProdLink} placeholder="https://wa.me/60..." />
        <SecondaryButton
          label={prodImage ? (lang === "ms" ? "Gambar Dipilih ✓" : "Photo Selected ✓") : lang === "ms" ? "Muat Naik Foto Produk" : "Upload Product Photo"}
          onPress={handlePickProductPhoto}
        />
        <PrimaryButton
          label={lang === "ms" ? "Tambah ke Pustaka Produk" : "Add to Product Library"}
          onPress={handleAddProduct}
          icon={<Plus size={16} color={colors.accentText} />}
        />

        {products.length > 0 && <Hairline />}
        {products.map((p) => (
          <View
            key={p.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: SPACING.md,
              paddingVertical: SPACING.sm,
            }}
          >
            {p.imageUri ? (
              <Image source={{ uri: p.imageUri }} style={{ width: 44, height: 44, borderRadius: RADIUS.sm }} />
            ) : null}
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>{p.name}</Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                {p.price ? `${p.price} · ` : ""}
                {p.approvedBenefits || p.description}
              </Text>
            </View>
            <Pressable onPress={() => deleteProduct(p.id)} hitSlop={10}>
              <Trash2 size={16} color={colors.danger} />
            </Pressable>
          </View>
        ))}
      </BottomSheet>

      {/* SHEET 4: CONNECTED ACCOUNTS */}
      <BottomSheet
        visible={sheet === "accounts"}
        title={t.profile.connectedAccounts}
        onClose={() => setSheet(null)}
      >
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
          {lang === "ms"
            ? "Sambungan menggunakan OAuth rasmi. Skriva tidak pernah meminta atau menyimpan kata laluan media sosial anda."
            : "Official OAuth only. Skriva never asks for or stores social media passwords."}
        </Text>
        {PLATFORM_LIST.map((pid) => {
          const adapter = PLATFORM_ADAPTERS[pid];
          const acc = accounts.find((a) => a.platform === pid);
          return (
            <View key={pid} style={{ gap: SPACING.sm }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>{adapter.name}</Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                    {acc?.connected && acc.username ? `${adapter.handlePrefix}${acc.username}` : lang === "ms" ? adapter.notesMs : adapter.notesEn}
                  </Text>
                </View>
                {acc?.connected ? (
                  <SecondaryButton label={t.common.disconnect} onPress={() => disconnectAccount(pid)} danger />
                ) : (
                  <PrimaryButton label={t.common.connect} onPress={() => handleConnectOAuth(pid)} />
                )}
              </View>
              <Hairline />
            </View>
          );
        })}
      </BottomSheet>

      {/* SHEET 5: SUBSCRIPTION ENGINE (RM39 / RM79 / RM149) */}
      <BottomSheet
        visible={sheet === "subscription"}
        title={t.profile.subscription}
        onClose={() => setSheet(null)}
      >
        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
          {lang === "ms"
            ? "Kos penjanaan video diasingkan daripada kuota teks bulanan. Harga & kuota diurus dari pelayan."
            : "Video generation usage is tracked separately from monthly text allowances."}
        </Text>
        {COMMERCIAL_PLANS.map((plan) => {
          const isCurrent = session?.plan === plan.id;
          return (
            <View
              key={plan.id}
              style={{
                padding: SPACING.lg,
                borderRadius: RADIUS.lg,
                borderWidth: 1,
                borderColor: plan.recommended ? colors.accent : colors.borderStrong,
                backgroundColor: colors.surface,
                gap: SPACING.md,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>{plan.name}</Text>
                <Text style={[TYPOGRAPHY.h2, { color: colors.accent }]}>
                  RM{plan.priceRm}
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                    /{lang === "ms" ? "bln" : "mo"}
                  </Text>
                </Text>
              </View>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                {lang === "ms" ? plan.taglineMs : plan.taglineEn}
              </Text>
              <View style={{ gap: 6 }}>
                {(lang === "ms" ? plan.featuresMs : plan.featuresEn).map((feat) => (
                  <Text key={feat} style={[TYPOGRAPHY.caption, { color: colors.textPrimary }]}>
                    • {feat}
                  </Text>
                ))}
              </View>
              <PrimaryButton
                label={
                  isCurrent
                    ? lang === "ms"
                      ? "Pelan Semasa"
                      : "Current Plan"
                    : lang === "ms"
                      ? `Pilih ${plan.name}`
                      : `Choose ${plan.name}`
                }
                disabled={isCurrent}
                onPress={() => handleUpgradePlan(plan.id)}
              />
            </View>
          );
        })}
      </BottomSheet>
    </View>
  );
}
