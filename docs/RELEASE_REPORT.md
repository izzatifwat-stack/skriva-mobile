# Skriva Mobile — Final Architecture & Release Readiness Report

**Date:** 7 December 2026  
**Workspace:** `C:\Skriva\skriva-mobile\` (100% isolated from SkrivaFlow, Skriva Web & SkrivaExt)  
**Brand Positioning:** *"Anda fokus pada bisnes. Skriva urus media sosial anda."*

---

## 1. Architecture
- **Mobile Framework:** React Native `0.76.7` + Expo SDK `52` + strict TypeScript (`5.7.3`) — Android-first (`my.skriva.mobile`) with full iOS & Web compatibility.
- **Design System (`src/theme/tokens.ts`, `ThemeContext.tsx`, `src/components/ui.tsx`):** Monochromatic dark (`#0A0A0B`) & light (`#FAFAFB`) editorial themes with restrained Skriva cyan accent (`#00C8D7` / `#0891B2`), strict 8pt spacing, >=48px touch targets, native bottom sheets, haptics, and official Skriva logo assets (`assets/logoskriva.png`, `assets/logoskriva-mark.png`, `assets/icon-512.png`). Zero purple AI themes, zero decorative clutter.
- **Navigation (`App.tsx`):** Strictly 5 bottom navigation items (`Utama`, `Jadual`, `Cipta` [central primary action], `Inbox`, `Profil`). Bilingual Bahasa Melayu Malaysia (default) + English.
- **State & Multi-Tenant Isolation (`src/context/AppStateContext.tsx`, `src/services/storage.ts`):** All client data (persona, products, autopilot rules, local drafts, engage queue) is strictly namespaced per authenticated email with one-tap persona reset.

## 2. Implemented Features
- **Onboarding (`src/screens/OnboardingScreen.tsx`):** 6-step ~2-minute setup (Welcome + Login/7-Day Trial → Official OAuth Social Connect → Essential Business Profile & Brand Photo Upload → Posting Frequency → Live AI First Preview → Review-First vs Autopilot Activation).
- **Home (`src/screens/HomeScreen.tsx`):** Greeting, clear Autopilot status (`"Skriva sedang bekerja."`), single Autopilot switch + **Emergency Pause Kill Switch**, Smart Daily Report with strictly verified counts (zero mock metrics), Needs Attention alert, Connected Accounts strip.
- **Content Studio & Repurposing (`src/screens/CreateScreen.tsx`, `src/services/repurposeEngine.ts`):** 8 zero-prompt quick actions, Product Library picker, image upload (`expo-image-picker`), voice dictation trigger, **1-Tap 4-Platform Repurposing** (Threads conversational chain, Facebook structured story, Instagram caption + 4 carousel slides + visual concept, TikTok hook + 30s script + shot list), edit/regenerate/schedule/publish or 1-tap assisted copy & deep link.
- **Content Calendar (`src/screens/ScheduleScreen.tsx`):** 5 filters (`Hari Ini`, `Akan Datang`, `Diterbitkan`, `Draf`, `Perlu Semakan`), edit & reschedule bottom sheet, Malaysian peak-time hints, honest status badges.
- **Smart Inbox, Smart Engage & Discover (`src/screens/InboxScreen.tsx`):** Comment intent classifier (`enquiry`, `question`, `complaint`, `compliment`, `needs_human`, `noise`), Human Touch reply drafting via SkrivaFlow V2 Intelligent Model Routing (GLM 5.3 Flash + DeepSeek V4.1 Flash 1017 P1 + P0 human review escalation), duplicate-reply prevention, and transparent 1-tap assisted Smart Engage & Niche Account Discovery via official deep links.
- **Profile & Contextual Settings (`src/screens/ProfileScreen.tsx`):** Native bottom sheets for **Autopilot Center** (independent toggles, Quiet Hours, per-platform pause, capability tags), **Business Persona & Voice**, **Product Library**, **Connected Social Accounts**, **Subscription Plans (`RM39 / RM79 / RM149`)**, Dark/Light toggle, BM/EN toggle, and Sign Out.

## 3. Reused Services (`https://skrivagateway.izzatifwat.workers.dev`)
- Auth: `/api/auth/login`, `/api/auth/register-trial`, `/api/user/me`
- AI & Routing: `/api/generate`, `/api/threads/generate`, `/api/flow/v2/persona`, `/api/flow/v2/engine/respond`, `/api/extension/generate` (trial preview fallback)
- Social APIs: `/api/threads/*`, `/api/facebook/*`, `/api/instagram/*`, `/api/tiktok/*`
- Scheduler & Billing: `/api/threads/automation/queue`, `/api/threads/automation/pause`, `/api/checkout`

## 4. Platform Capability Limitations & Policy Boundary
- **Threads:** Server-side auto-post, scheduling, comment fetching & replies supported via official Meta Threads API. External public commenting/liking uses transparent 1-tap assisted workflow (AI draft + official deep link).
- **Facebook Page & Instagram Pro:** Official OAuth & Page/Professional publishing supported; personal profile automation and external liking/commenting are API-restricted and handled via transparent assisted workflow.
- **TikTok:** Private/draft publishing pending TikTok Direct Post public audit; Studio transparently produces scripts, hooks & shot lists rather than claiming to render full videos automatically.
- **Why Hidden Phone-Takeover / Android Accessibility Bots Are Excluded:** Using `AccessibilityService` to simulate taps/likes/comments inside third-party apps violates Google Play policy (leading to developer account termination) and platform ToS. Skriva Mobile instead uses official server-side APIs for everything permitted and blazing-fast 1-tap assisted deep links for external engagement.

## 5. Required Developer Approvals Before Store Release
1. **Google Play Console:** Create `my.skriva.mobile` app listing, configure Google Play Billing product IDs (`starter_39`, `autopilot_79`, `business_149`), complete Data Safety form.
2. **Meta App Review:** Verify `threads_content_publish`, `threads_manage_replies`, `pages_manage_posts`, `instagram_content_publish` for public live users.
3. **TikTok Developer Portal:** Complete Direct Post audit to flip `TIKTOK_PUBLIC_POSTS_ENABLED = "true"` in `wrangler.skrivagateway.toml`.
4. **EAS Build / Android Signing:** Configure Expo EAS (`eas.json`) with release keystore (note: local host currently has no JDK/`ANDROID_HOME` installed; EAS cloud build produces signed `.aab` / `.apk` cleanly).

## 6. Testing Results (Verified Real Execution)
- `npx tsc --noEmit`: **PASS (0 errors)**
- `node --experimental-strip-types tests/run-tests.ts`: **PASS (8/8 checks)** — brand assets, 4-platform capability matrix, prompt-injection sanitizer, medical/legal/financial P0 intent escalation, RM39/RM79/RM149 plan verification, 8pt/48px/no-purple tokens, bilingual i18n jargon check, zero leaked API keys.
- `npx expo export --platform web --output-dir .dist-web`: **PASS (1,826 modules bundled in 11.8s, `logoskriva-mark.png` embedded)**.
- `node c:\Skriva\tools\skriva-workspace-audit.mjs`: **🟢 HEALTHY (0 errors)** — zero regressions to Skriva Web, SkrivaFlow, or SkrivaExt.

## 7. Operating Cost Estimates (Per Active User / Month)
- **AI Text (GLM 5.3 Flash via AsAi/Runware):** ~RM0.002–0.006 per generation → ~RM0.50–RM1.50/user/month at 200 generations.
- **Complex Reasoning (DeepSeek V4.1 Flash 1017, ~10% of inbox replies):** ~RM0.20/user/month.
- **Cloudflare Workers + D1 + R2:** Included in existing Skriva Cloudflare plan (~RM0.15/user amortized at scale).
- **Gross Margin:** >90% across `Starter (RM39)`, `Autopilot (RM79)`, and `Business (RM149)` tiers (excluding optional separate video credits).

## 8. Known Limitations / Next P2 Steps
- Voice note button currently guides users to native OS keyboard dictation; native Whisper audio upload can be wired via `expo-av` + existing Whisper flow in P2.
- Facebook Page & Instagram scheduled post creation currently saves drafts/schedules via local + server sync; adding a dedicated mobile `/api/mobile/schedule` endpoint in `skrivagateway` will unify multi-platform server queues alongside Threads.
- Local `.apk`/`.aab` native build requires either installing Android SDK + JDK 17 locally or running `npx eas build -p android --profile preview`.

## 9. Deployment Instructions
```powershell
cd c:\Skriva\skriva-mobile
npm run typecheck
npm test
# Preview immediately on phone via Expo Go:
npx expo start
# Build signed Android APK / AAB via Expo EAS Cloud:
npx eas build --platform android --profile preview
```

## 10. Rollback Procedure
`C:\Skriva\skriva-mobile\` is completely isolated from `public/_worker.js`, `src/dashboard.jsx`, and `skrivaext/`. To roll back Skriva Mobile completely without affecting any live Skriva service, simply revert or remove the `skriva-mobile/` directory and halt mobile distribution in Expo/Play Console.
