import fs from "node:fs";
import path from "node:path";

const HOST = "https://skriva-mobile.izzatifwat.workers.dev";
const OUT_DIR = path.join(process.cwd(), "release");
fs.mkdirSync(OUT_DIR, { recursive: true });

const payload = {
  additionalTrustedOrigins: [],
  appVersion: "1.0.0.0",
  appVersionCode: 1,
  backgroundColor: "#0A0A0B",
  display: "standalone",
  enableSiteSettingsShortcut: true,
  enableNotifications: false,
  includeSourceCode: false,
  fallbackType: "customtabs",
  features: {
    locationDelegation: { enabled: false },
    playBilling: { enabled: false },
  },
  host: HOST,
  pwaUrl: HOST,
  startUrl: "/",
  webManifestUrl: `${HOST}/manifest.json`,
  iconUrl: `${HOST}/icon-512.png`,
  maskableIconUrl: `${HOST}/icon-512.png`,
  launcherName: "Skriva",
  name: "Skriva",
  navigationColor: "#0A0A0B",
  navigationColorDark: "#0A0A0B",
  navigationDividerColor: "#0A0A0B",
  navigationDividerColorDark: "#0A0A0B",
  orientation: "portrait",
  packageId: "my.skriva.mobile",
  signingMode: "new",
  signing: {
    file: null,
    alias: "skriva-mobile",
    fullName: "Izzat Ifwat",
    organization: "Skriva",
    organizationalUnit: "Mobile",
    countryCode: "MY",
    keyPassword: "SkrivaMobile2026Key!",
    storePassword: "SkrivaMobile2026Store!",
  },
  splashScreenFadeOutDuration: 250,
  themeColor: "#0A0A0B",
  themeColorDark: "#0A0A0B",
};

console.log("Requesting signed Android APK package from PWABuilder CloudAPK...");
const res = await fetch("https://pwabuilder-cloudapk.azurewebsites.net/generateAppPackage", {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "platform-identifier": "ServerUI",
    "platform-identifier-version": "1.0.0",
  },
  body: JSON.stringify(payload),
});

console.log("CloudAPK HTTP:", res.status, res.statusText);
if (!res.ok) {
  const errText = await res.text();
  throw new Error(`CloudAPK failed (${res.status}): ${errText}`);
}

const zipPath = path.join(OUT_DIR, "skriva-mobile-android.zip");
const buf = Buffer.from(await res.arrayBuffer());
fs.writeFileSync(zipPath, buf);
console.log(`Saved ${zipPath} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
