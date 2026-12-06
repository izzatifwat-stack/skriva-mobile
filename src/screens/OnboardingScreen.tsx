import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as ImagePicker from "expo-image-picker";
import { Check, ChevronRight, ShieldCheck, Sparkles, Upload } from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import { useI18n } from "../i18n/I18nContext";
import { useAppState } from "../context/AppStateContext";
import { RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from "../theme/tokens";
import {
  CapabilityTag,
  Hairline,
  PrimaryButton,
  SecondaryButton,
  SkrivaLogo,
  SurfaceField,
  triggerHaptic,
} from "../components/ui";
import {
  getOAuthStartUrl,
  PLATFORM_ADAPTERS,
  PLATFORM_LIST,
} from "../adapters/platformCapabilities";
import {
  API_BASE_URL,
  generatePlatformContent,
  loginWithEmail,
  registerTrialAccount,
} from "../services/skrivaApi";
import { PlatformId, WritingStylePreset } from "../types";

const STYLE_OPTIONS: { id: WritingStylePreset; labelMs: string; labelEn: string }[] = [
  { id: "melayu_santai", labelMs: "Santai & Mesra", labelEn: "Casual & Friendly" },
  { id: "founder_marhaen", labelMs: "Gaya Usahawan", labelEn: "Founder Authentic" },
  { id: "mesra_pelanggan", labelMs: "Layanan Pelanggan", labelEn: "Warm Service" },
  { id: "pendidik_pakar", labelMs: "Kongsi Ilmu & Tip", labelEn: "Educational" },
  { id: "professional_corporate", labelMs: "Profesional & Kemas", labelEn: "Professional" },
];

export function OnboardingScreen() {
  const { colors } = useTheme();
  const { lang, t, toggleLang } = useI18n();
  const {
    session,
    accounts,
    persona,
    setSessionAndLoad,
    updatePersona,
    updateAutopilot,
    completeOnboarding,
    refreshLiveStatus,
  } = useAppState();

  const [step, setStep] = useState<number>(session ? 2 : 1);
  const [authMode, setAuthMode] = useState<"login" | "trial">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Step 3: Essential business profile
  const [businessName, setBusinessName] = useState(persona.businessName);
  const [industry, setIndustry] = useState(persona.industry);
  const [productsSummary, setProductsSummary] = useState(persona.productsSummary);
  const [targetAudience, setTargetAudience] = useState(persona.targetAudience);
  const [writingStyle, setWritingStyle] = useState<WritingStylePreset>(persona.writingStyle);
  const [brandAssets, setBrandAssets] = useState<string[]>(persona.brandAssetUris);

  // Step 4: Frequency
  const [freq, setFreq] = useState<number>(persona.postingFrequencyPerDay || 2);

  // Step 5: Live first AI preview
  const [previewText, setPreviewText] = useState("");
  const [previewBusy, setPreviewBusy] = useState(false);

  // Step 6: Review mode selection
  const [reviewBeforePublish, setReviewBeforePublish] = useState(true);

  const handleAuth = async () => {
    setErrorMsg("");
    if (!email.trim() || !password.trim()) {
      setErrorMsg(lang === "ms" ? "Sila isi emel dan kata laluan." : "Please enter email and password.");
      return;
    }
    setBusy(true);
    try {
      const nextSession =
        authMode === "login"
          ? await loginWithEmail(email, password)
          : await registerTrialAccount({
              name: name.trim() || email.split("@")[0],
              email,
              password,
            });
      await setSessionAndLoad(nextSession);
      triggerHaptic("success");
      setStep(2);
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal log masuk. Sila semak maklumat anda.");
    } finally {
      setBusy(false);
    }
  };

  const handleConnectPlatform = async (platform: PlatformId) => {
    if (!session) return;
    const url = getOAuthStartUrl(API_BASE_URL, platform, session.email);
    await WebBrowser.openBrowserAsync(url);
    await refreshLiveStatus();
  };

  const handlePickBrandAsset = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setBrandAssets((prev) => [res.assets[0].uri, ...prev].slice(0, 4));
    }
  };

  const saveBusinessStep = async () => {
    if (!businessName.trim() || !productsSummary.trim()) {
      Alert.alert(
        "Skriva",
        lang === "ms"
          ? "Isi nama bisnes dan produk/servis utama dahulu."
          : "Please enter your business name and main product/service."
      );
      return;
    }
    await updatePersona({
      businessName: businessName.trim(),
      industry: industry.trim() || "Usahawan Tempatan",
      productsSummary: productsSummary.trim(),
      targetAudience: targetAudience.trim() || "Pelanggan Malaysia",
      writingStyle,
      preferredLanguage: lang,
      brandAssetUris: brandAssets,
    });
    setStep(4);
  };

  const generateFirstPreview = async () => {
    if (!session) return;
    setPreviewBusy(true);
    setPreviewText("");
    try {
      const res = await generatePlatformContent({
        email: session.email,
        token: session.token,
        platform: "threads",
        idea: `Perkenalkan ${businessName || "bisnes saya"} (${productsSummary}) secara santai kepada ${targetAudience || "pelanggan"}`,
        goal: "Soft Sell",
        persona: {
          ...persona,
          businessName,
          industry,
          productsSummary,
          targetAudience,
          writingStyle,
        },
        language: lang,
      });
      setPreviewText(res.text);
    } catch (err: any) {
      setPreviewText(
        lang === "ms"
          ? `Tidak dapat memuatkan pratonton sekarang (${err?.message || "sambungan perlahan"}). Anda masih boleh teruskan dan jana di Studio.`
          : `Could not load preview right now (${err?.message || "slow network"}). You can continue and generate inside Studio.`
      );
    } finally {
      setPreviewBusy(false);
    }
  };

  const handleFinish = async () => {
    setBusy(true);
    try {
      await updatePersona({ postingFrequencyPerDay: freq });
      await updateAutopilot({
        globalActive: true,
        emergencyPaused: false,
        mode: reviewBeforePublish ? "review" : "auto",
        postsPerDay: freq,
        autoPost: !reviewBeforePublish,
      });
      await completeOnboarding();
      triggerHaptic("success");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: SPACING.xl,
          paddingTop: SPACING.huge,
          paddingBottom: SPACING.section,
          gap: SPACING.xxl,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top bar: Official Skriva Logo + Language toggle */}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <SkrivaLogo size={32} />
          <Pressable
            onPress={toggleLang}
            style={{
              paddingHorizontal: SPACING.md,
              paddingVertical: SPACING.xs + 2,
              borderRadius: RADIUS.pill,
              borderWidth: 1,
              borderColor: colors.borderStrong,
            }}
          >
            <Text style={[TYPOGRAPHY.micro, { color: colors.textSecondary }]}>
              {lang === "ms" ? "BM · EN" : "EN · BM"}
            </Text>
          </Pressable>
        </View>

        {/* Minimal 6-segment progress line */}
        <View style={{ flexDirection: "row", gap: 6 }}>
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <View
              key={idx}
              style={{
                flex: 1,
                height: 3,
                borderRadius: 2,
                backgroundColor: idx <= step ? colors.accent : colors.borderStrong,
              }}
            />
          ))}
        </View>

        {/* STEP 1: Welcome & Sign In / 7-Day Trial */}
        {step === 1 && (
          <View style={{ gap: SPACING.xl }}>
            <View style={{ gap: SPACING.sm }}>
              <Text style={[TYPOGRAPHY.display, { color: colors.textPrimary }]}>
                {t.onboarding.welcomeTitle}
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                {t.brandTagline}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: SPACING.xs }]}>
                {t.onboarding.welcomeBody}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                backgroundColor: colors.surfaceSubtle,
                borderRadius: RADIUS.md,
                padding: 4,
              }}
            >
              {(["login", "trial"] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => {
                    setAuthMode(m);
                    setErrorMsg("");
                  }}
                  style={{
                    flex: 1,
                    minHeight: 40,
                    borderRadius: RADIUS.sm + 2,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: authMode === m ? colors.surface : "transparent",
                  }}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.captionStrong,
                      { color: authMode === m ? colors.textPrimary : colors.textMuted },
                    ]}
                  >
                    {m === "login"
                      ? lang === "ms"
                        ? "Masuk Akaun"
                        : "Sign In"
                      : lang === "ms"
                        ? "Percubaan 7 Hari"
                        : "7-Day Free Trial"}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={{ gap: SPACING.md }}>
              {authMode === "trial" && (
                <SurfaceField
                  label={lang === "ms" ? "Nama anda" : "Your name"}
                  value={name}
                  onChangeText={setName}
                  placeholder={lang === "ms" ? "Cth: Aiman Razak" : "e.g. Aiman Razak"}
                />
              )}
              <SurfaceField
                label={lang === "ms" ? "Emel" : "Email"}
                value={email}
                onChangeText={setEmail}
                placeholder={t.onboarding.emailPlaceholder}
                keyboardType="email-address"
              />
              <SurfaceField
                label={lang === "ms" ? "Kata laluan" : "Password"}
                value={password}
                onChangeText={setPassword}
                placeholder={t.onboarding.passwordPlaceholder}
                secureTextEntry
              />
              {errorMsg ? (
                <Text style={[TYPOGRAPHY.caption, { color: colors.danger }]}>{errorMsg}</Text>
              ) : null}
            </View>

            <PrimaryButton
              label={authMode === "login" ? t.onboarding.signInBtn : t.onboarding.tryTrialBtn}
              onPress={handleAuth}
              loading={busy}
            />

            <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.sm }}>
              <ShieldCheck size={16} color={colors.textMuted} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, flex: 1 }]}>
                {lang === "ms"
                  ? "Tiada kad kredit diperlukan untuk mencuba. Data bisnes anda diasingkan sepenuhnya."
                  : "No credit card required to try. Your business data stays strictly private."}
              </Text>
            </View>
          </View>
        )}

        {/* STEP 2: Connect Social Accounts (Official OAuth) */}
        {step === 2 && (
          <View style={{ gap: SPACING.xl }}>
            <View style={{ gap: SPACING.xs }}>
              <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>
                {t.onboarding.stepConnect}
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                {t.onboarding.stepConnectSub}
              </Text>
            </View>

            <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
              {PLATFORM_LIST.map((pid) => {
                const adapter = PLATFORM_ADAPTERS[pid];
                const acc = accounts.find((a) => a.platform === pid);
                return (
                  <View key={pid}>
                    <View
                      style={{
                        paddingVertical: SPACING.lg,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: SPACING.md,
                      }}
                    >
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.sm }}>
                          <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>
                            {adapter.name}
                          </Text>
                          <CapabilityTag
                            support={adapter.autoPost}
                            label={
                              adapter.autoPost === "auto"
                                ? t.common.autoLabel
                                : t.common.assistedLabel
                            }
                          />
                        </View>
                        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                          {acc?.connected && acc.username
                            ? `${adapter.handlePrefix}${acc.username}`
                            : lang === "ms"
                              ? adapter.notesMs
                              : adapter.notesEn}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleConnectPlatform(pid)}
                        style={{
                          minHeight: 40,
                          paddingHorizontal: SPACING.lg,
                          borderRadius: RADIUS.pill,
                          borderWidth: 1,
                          borderColor: acc?.connected ? colors.success : colors.borderStrong,
                          backgroundColor: acc?.connected ? colors.successSoft : "transparent",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          style={[
                            TYPOGRAPHY.captionStrong,
                            { color: acc?.connected ? colors.success : colors.textPrimary },
                          ]}
                        >
                          {acc?.connected ? t.common.connected : t.common.connect}
                        </Text>
                      </Pressable>
                    </View>
                    <Hairline />
                  </View>
                );
              })}
            </View>

            <View style={{ gap: SPACING.sm }}>
              <PrimaryButton label={t.onboarding.next} onPress={() => setStep(3)} />
              <SecondaryButton label={t.onboarding.skip} onPress={() => setStep(3)} />
            </View>
          </View>
        )}

        {/* STEP 3: Tell Skriva About Your Business */}
        {step === 3 && (
          <View style={{ gap: SPACING.xl }}>
            <View style={{ gap: SPACING.xs }}>
              <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>
                {t.onboarding.stepBusiness}
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                {t.onboarding.stepBusinessSub}
              </Text>
            </View>

            <View style={{ gap: SPACING.md }}>
              <SurfaceField
                label={lang === "ms" ? "Nama bisnes / jenama *" : "Business name *"}
                value={businessName}
                onChangeText={setBusinessName}
                placeholder={lang === "ms" ? "Cth: Kopi Nusantara / TwinByte Bakes" : "e.g. Nusantara Coffee"}
              />
              <SurfaceField
                label={lang === "ms" ? "Industri" : "Industry"}
                value={industry}
                onChangeText={setIndustry}
                placeholder={lang === "ms" ? "Cth: Makanan, Kesihatan, Servis, Fesyen" : "e.g. F&B, Retail, Services"}
              />
              <SurfaceField
                label={lang === "ms" ? "Produk atau servis utama *" : "Main products or services *"}
                value={productsSummary}
                onChangeText={setProductsSummary}
                placeholder={
                  lang === "ms"
                    ? "Cth: Kek brownies moist untuk majlis & tempahan harian"
                    : "e.g. Moist brownies for events & daily orders"
                }
                multiline
              />
              <SurfaceField
                label={lang === "ms" ? "Siapa pelanggan sasaran anda?" : "Who is your target audience?"}
                value={targetAudience}
                onChangeText={setTargetAudience}
                placeholder={lang === "ms" ? "Cth: Ibu bekerja, pemilik bisnes di Lembah Klang" : "e.g. Busy parents & local SMEs"}
              />

              <View style={{ gap: SPACING.sm }}>
                <Text style={[TYPOGRAPHY.captionStrong, { color: colors.textSecondary }]}>
                  {lang === "ms" ? "Gaya komunikasi pilihan" : "Preferred communication style"}
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm }}>
                  {STYLE_OPTIONS.map((opt) => {
                    const active = writingStyle === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => {
                          triggerHaptic("light");
                          setWritingStyle(opt.id);
                        }}
                        style={{
                          minHeight: 40,
                          paddingHorizontal: SPACING.md,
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
                          {lang === "ms" ? opt.labelMs : opt.labelEn}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={{ gap: SPACING.sm }}>
                <Text style={[TYPOGRAPHY.captionStrong, { color: colors.textSecondary }]}>
                  {lang === "ms" ? "Foto produk / aset jenama (pilihan)" : "Product photos / brand assets (optional)"}
                </Text>
                <SecondaryButton
                  label={lang === "ms" ? "Muat Naik Foto Produk" : "Upload Product Photo"}
                  onPress={handlePickBrandAsset}
                  icon={<Upload size={16} color={colors.textPrimary} />}
                />
                {brandAssets.length > 0 && (
                  <View style={{ flexDirection: "row", gap: SPACING.sm, marginTop: SPACING.xs }}>
                    {brandAssets.map((uri) => (
                      <Image
                        key={uri}
                        source={{ uri }}
                        style={{ width: 56, height: 56, borderRadius: RADIUS.sm }}
                      />
                    ))}
                  </View>
                )}
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: SPACING.md }}>
              <SecondaryButton label={t.onboarding.back} onPress={() => setStep(2)} style={{ flex: 1 }} />
              <PrimaryButton label={t.onboarding.next} onPress={saveBusinessStep} style={{ flex: 2 }} />
            </View>
          </View>
        )}

        {/* STEP 4: Posting Frequency */}
        {step === 4 && (
          <View style={{ gap: SPACING.xl }}>
            <View style={{ gap: SPACING.xs }}>
              <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>
                {t.onboarding.stepFrequency}
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                {t.onboarding.stepFrequencySub}
              </Text>
            </View>

            <View style={{ gap: SPACING.md }}>
              {[
                { count: 1, titleMs: "1 kali sehari", titleEn: "Once daily", subMs: "Konsisten & tenang untuk mula", subEn: "Calm & steady cadence" },
                { count: 2, titleMs: "2 kali sehari (Disyorkan)", titleEn: "Twice daily (Recommended)", subMs: "Seimbang antara ilmu & promosi", subEn: "Balanced value and promotion" },
                { count: 3, titleMs: "3 kali sehari", titleEn: "3 times daily", subMs: "Pertumbuhan pantas & aktif", subEn: "Active brand visibility" },
              ].map((opt) => {
                const selected = freq === opt.count;
                return (
                  <Pressable
                    key={opt.count}
                    onPress={() => {
                      triggerHaptic("light");
                      setFreq(opt.count);
                    }}
                    style={{
                      minHeight: 72,
                      paddingHorizontal: SPACING.lg,
                      paddingVertical: SPACING.md,
                      borderRadius: RADIUS.lg,
                      borderWidth: 1,
                      borderColor: selected ? colors.accent : colors.borderStrong,
                      backgroundColor: selected ? colors.accentSoft : colors.surface,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <View style={{ gap: 2 }}>
                      <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>
                        {lang === "ms" ? opt.titleMs : opt.titleEn}
                      </Text>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                        {lang === "ms" ? opt.subMs : opt.subEn}
                      </Text>
                    </View>
                    {selected ? <Check size={20} color={colors.accent} /> : null}
                  </Pressable>
                );
              })}
            </View>

            <View style={{ flexDirection: "row", gap: SPACING.md }}>
              <SecondaryButton label={t.onboarding.back} onPress={() => setStep(3)} style={{ flex: 1 }} />
              <PrimaryButton
                label={t.onboarding.next}
                onPress={() => {
                  setStep(5);
                  generateFirstPreview();
                }}
                style={{ flex: 2 }}
              />
            </View>
          </View>
        )}

        {/* STEP 5: Preview First AI Content */}
        {step === 5 && (
          <View style={{ gap: SPACING.xl }}>
            <View style={{ gap: SPACING.xs }}>
              <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>
                {t.onboarding.stepPreview}
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                {t.onboarding.stepPreviewSub}
              </Text>
            </View>

            <View
              style={{
                padding: SPACING.xl,
                borderRadius: RADIUS.lg,
                borderWidth: 1,
                borderColor: colors.borderStrong,
                backgroundColor: colors.surface,
                minHeight: 160,
                justifyContent: previewBusy ? "center" : "flex-start",
                gap: SPACING.md,
              }}
            >
              {previewBusy ? (
                <View style={{ alignItems: "center", gap: SPACING.md }}>
                  <ActivityIndicator color={colors.accent} />
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {t.create.generating}
                  </Text>
                </View>
              ) : (
                <>
                  <Text style={[TYPOGRAPHY.micro, { color: colors.accent }]}>
                    {businessName || "SKRIVA PREVIEW"} · THREADS
                  </Text>
                  <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                    {previewText}
                  </Text>
                </>
              )}
            </View>

            <SecondaryButton
              label={t.create.regenerate}
              onPress={generateFirstPreview}
              disabled={previewBusy}
              icon={<Sparkles size={16} color={colors.textPrimary} />}
            />

            <View style={{ flexDirection: "row", gap: SPACING.md }}>
              <SecondaryButton label={t.onboarding.back} onPress={() => setStep(4)} style={{ flex: 1 }} />
              <PrimaryButton label={t.onboarding.next} onPress={() => setStep(6)} style={{ flex: 2 }} />
            </View>
          </View>
        )}

        {/* STEP 6: Review & Start Skriva */}
        {step === 6 && (
          <View style={{ gap: SPACING.xl }}>
            <View style={{ gap: SPACING.xs }}>
              <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>
                {t.onboarding.stepStart}
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                {t.onboarding.stepStartSub}
              </Text>
            </View>

            <View style={{ gap: SPACING.md }}>
              {[
                {
                  review: true,
                  titleMs: "Semak sebelum siar (Disyorkan)",
                  titleEn: "Review before publish (Recommended)",
                  descMs: "Skriva sediakan draf setiap hari. Anda tekan Lulus bila puas hati.",
                  descEn: "Skriva prepares drafts daily. You approve with one tap.",
                },
                {
                  review: false,
                  titleMs: "Autopilot Penuh (Akaun Rasmi)",
                  titleEn: "Full Autopilot (Supported Accounts)",
                  descMs: "Terus siar secara automatik mengikut jadual bagi akaun yang disokong API.",
                  descEn: "Automatically publishes on schedule for API-supported accounts.",
                },
              ].map((opt) => {
                const selected = reviewBeforePublish === opt.review;
                return (
                  <Pressable
                    key={String(opt.review)}
                    onPress={() => {
                      triggerHaptic("light");
                      setReviewBeforePublish(opt.review);
                    }}
                    style={{
                      padding: SPACING.lg,
                      borderRadius: RADIUS.lg,
                      borderWidth: 1,
                      borderColor: selected ? colors.accent : colors.borderStrong,
                      backgroundColor: selected ? colors.accentSoft : colors.surface,
                      gap: 4,
                    }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.textPrimary }]}>
                        {lang === "ms" ? opt.titleMs : opt.titleEn}
                      </Text>
                      {selected ? <Check size={18} color={colors.accent} /> : null}
                    </View>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      {lang === "ms" ? opt.descMs : opt.descEn}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ flexDirection: "row", gap: SPACING.md }}>
              <SecondaryButton label={t.onboarding.back} onPress={() => setStep(5)} style={{ flex: 1 }} />
              <PrimaryButton
                label={t.onboarding.startSkriva}
                onPress={handleFinish}
                loading={busy}
                icon={<ChevronRight size={18} color={colors.accentText} />}
                style={{ flex: 2 }}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
