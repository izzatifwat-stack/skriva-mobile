import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const distDir = path.join(root, ".dist-web");

// Copy official Skriva icons to web root for Android APK & PWA manifest
fs.copyFileSync(path.join(root, "assets", "icon-512.png"), path.join(distDir, "icon-512.png"));
fs.copyFileSync(path.join(root, "assets", "logoskriva-mark.png"), path.join(distDir, "logoskriva-mark.png"));

// Write clean W3C Web App Manifest for Android TWA / PWABuilder CloudAPK
const manifest = {
  id: "/",
  name: "Skriva — Pembantu Media Sosial Anda",
  short_name: "Skriva",
  description: "Anda fokus pada bisnes. Skriva urus media sosial anda.",
  start_url: "/",
  scope: "/",
  display: "standalone",
  orientation: "portrait",
  background_color: "#0A0A0B",
  theme_color: "#0A0A0B",
  lang: "ms-MY",
  categories: ["business", "productivity", "social"],
  icons: [
    {
      src: "/icon-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icon-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ],
};
fs.writeFileSync(path.join(distDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");

// Inject manifest + mobile safe-area meta tags into .dist-web/index.html
const indexPath = path.join(distDir, "index.html");
let html = fs.readFileSync(indexPath, "utf8");
if (!html.includes('rel="manifest"')) {
  html = html.replace(
    "</head>",
    `  <link rel="manifest" href="/manifest.json" />\n  <meta name="theme-color" content="#0A0A0B" />\n  <meta name="apple-mobile-web-app-capable" content="yes" />\n  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />\n  <link rel="apple-touch-icon" href="/icon-512.png" />\n</head>`
  );
  fs.writeFileSync(indexPath, html, "utf8");
}

// Add _headers for proper APK download MIME type + security headers
fs.writeFileSync(
  path.join(distDir, "_headers"),
  [
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "",
    "/*.apk",
    "  Content-Type: application/vnd.android.package-archive",
    "  Content-Disposition: attachment; filename=\"SkrivaMobile.apk\"",
    "",
  ].join("\n"),
  "utf8"
);

console.log("Prepared .dist-web with manifest.json, official icons, and APK headers.");
