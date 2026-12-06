# Skriva Mobile — Architecture & Infrastructure Audit

> **"Anda fokus pada bisnes. Skriva urus media sosial anda."**

## 1. Existing Skriva Ecosystem Audit (`C:\Skriva`)

Skriva Mobile operates in a **100% isolated Expo / React Native + TypeScript workspace** (`C:\Skriva\skriva-mobile\`) so zero existing SkrivaFlow, web dashboard, or Chrome Extension files are altered or risked.

### Reused Production Services (`https://skrivagateway.izzatifwat.workers.dev`)
| Layer | Existing Infrastructure | Reused Endpoints / Tables |
|---|---|---|
| **Auth & Users** | Cloudflare Worker + D1 `skriva_db` | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/register-trial`, `GET /api/user/me` |
| **AI Content & Repurposing** | GLM 5.3 Flash (`asai/glm-5.3-flash` ↔ `zai:glm@5.3-flash`) | `POST /api/generate`, `POST /api/threads/generate`, `POST /api/product/analyze-image` |
| **Human Touch & Routing** | SkrivaFlow V2 (`src/flow-v2/human-touch-engine.js`) | `GET/POST /api/flow/v2/persona`, `POST /api/flow/v2/engine/respond` (GLM 5.3 Flash + DeepSeek V4.1 Flash 1017 P1 reasoning) |
| **Threads Official API** | Meta Threads OAuth (`threads.com/oauth/authorize`) | `/api/threads/oauth/start`, `/api/threads/status`, `/api/threads/publish`, `/api/threads/post-comments`, `/api/threads/reply-to-comment`, `/api/threads/automation/*` |
| **Facebook & Instagram** | Meta Graph API v21.0 | `/api/facebook/oauth/start`, `/api/facebook/status`, `/api/facebook/disconnect`, `/api/instagram/oauth/start`, `/api/instagram/status`, `/api/instagram/disconnect` |
| **TikTok Official API** | TikTok Content Posting API | `/api/tiktok/status`, `/api/tiktok/connect`, `/api/tiktok/publish`, `/api/tiktok/carousel/plan` |
| **Server-Side Scheduler** | Cloudflare Worker Cron (`* * * * *`) + D1 | `/api/autopost/list`, `/api/autopost/generate`, `/api/autopost/control`, `/api/autopost/item-update`, `/api/history/all` |
| **Media Storage** | Cloudflare R2 `skriva-videos` | Existing signed media routes |
| **Billing & Subscriptions** | HitPay + D1 `transactions` / `billing_events` | `/api/checkout`, `/api/subscription/cancel`, `/api/billing/history`, `/api/flow/v2/plans` |
| **Brand Assets** | `C:\Skriva\public\` | `logoskriva.png`, `logoskriva-mark.png`, `icon-512.png` |

## 2. Platform Capability Matrix & Compliance Boundary

Skriva Mobile **never** asks for social media passwords, **never** embeds hidden Android Accessibility clicker bots, **never** bypasses CAPTCHAs/rate limits, and **never** fakes publishing success.

| Platform | OAuth | Server Auto-Post | Server Schedule | Fetch & Auto-Reply Comments | External Engage / Discover |
|---|---|---|---|---|---|
| **Threads** | Official (`threads.com`) | Supported | Supported (Cron) | Supported (own posts) | Assisted 1-Tap (AI draft + Deep Link) |
| **Facebook Page** | Official (Meta Graph) | Supported (Page) | Supported (Cron) | Supported (Page) | Assisted 1-Tap (AI draft + Deep Link) |
| **Instagram Pro** | Official (Meta Graph) | Supported (Media) | Supported (Cron) | Assisted / Pending review | Assisted 1-Tap (AI draft + Deep Link) |
| **TikTok** | Official (Content API) | Draft / Private (Pending audit) | Assisted / Draft | Unsupported via API | Assisted 1-Tap (Hook/Script + Share) |

## 3. Navigation & Design System

- **Strict 5-Tab Bottom Navigation:** `Utama` (Home), `Jadual` (Schedule), `Cipta` (Create — central primary action), `Inbox` (Smart Inbox + Smart Engage), `Profil` (Autopilot Center, Persona, Product Library, Accounts, Subscription, Settings).
- **Monochromatic Luxury Palette (Dark & Light):** `#0A0A0B` / `#FAFAFB` canvases, hairline dividers, single restrained brand cyan accent (`#00C2D1` / `#0891B2`), strict 8pt spacing, >=48px touch targets, zero purple gradients or nested box clutter.
- **Bilingual:** Bahasa Melayu Malaysia (default) + English toggle.

## 4. Security, Reliability & Rollback

- Zero API keys stored in the mobile client; all model routing (`GLM 5.3 Flash` + `DeepSeek V4.1 Flash 1017`) remains server-side on `skrivagateway`.
- External social posts/comments treated as untrusted data (prompt-injection safe).
- Multi-tenant client isolation keyed by authenticated email/session token.
- Emergency Global Pause Kill Switch persisted & synced immediately.
- **Rollback Procedure:** Because `C:\Skriva\skriva-mobile\` is completely decoupled from `public/_worker.js` and `src/dashboard.jsx`, removing or reverting `skriva-mobile` has zero impact on production Skriva Web or SkrivaFlow.
