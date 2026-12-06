import { BusinessPersona, ProductItem, RepurposedBundle } from "../types";
import { generatePlatformContent } from "./skrivaApi";

/**
 * Content Repurposing Engine:
 * Transforms 1 core business idea into 4 genuinely platform-native formats
 * (Threads discussion chain, Facebook structured story, Instagram caption + carousel,
 * TikTok hook + shot-list script) while keeping facts 100% consistent.
 */
export async function repurposeIdeaAcrossPlatforms(params: {
  email: string;
  token?: string;
  idea: string;
  goal: string;
  persona: BusinessPersona;
  product?: ProductItem | null;
  language: "ms" | "en";
}): Promise<RepurposedBundle> {
  const { email, token, idea, goal, persona, product, language } = params;

  const [thRes, fbRes, igRes, ttRes] = await Promise.all([
    generatePlatformContent({
      email,
      token,
      platform: "threads",
      idea: `${idea} (Format Threads: perbualan ringkas & tajam, bawah 450 aksara)`,
      goal,
      persona,
      product,
      language,
    }),
    generatePlatformContent({
      email,
      token,
      platform: "facebook",
      idea: `${idea} (Format Facebook: 3-4 perenggan storytelling & edukasi mudah baca)`,
      goal,
      persona,
      product,
      language,
    }),
    generatePlatformContent({
      email,
      token,
      platform: "instagram",
      idea: `${idea} (Format Instagram: kapsyen visual ringkas + 4 idea slide carousel)`,
      goal,
      persona,
      product,
      language,
    }),
    generatePlatformContent({
      email,
      token,
      platform: "tiktok",
      idea: `${idea} (Format TikTok: hook 3 saat, skrip pendek 30 saat & cadangan rakaman)`,
      goal,
      persona,
      product,
      language,
    }),
  ]);

  const igLines = igRes.text.split(/\n+/).filter(Boolean);
  const carouselSlides = [
    `Slide 1 (Hook): ${igLines[0] || idea}`,
    `Slide 2 (Realiti): Kenapa ramai hadapi masalah ini setiap hari`,
    `Slide 3 (Solusi): ${product?.name || persona.productsSummary || "Pendekatan lebih praktikal"}`,
    `Slide 4 (Tindakan): ${persona.preferredCta || "Simpan untuk rujukan atau DM untuk info"}`,
  ];

  const ttLines = ttRes.text.split(/\n+/).filter(Boolean);
  const tiktokHook = ttLines[0] || idea;

  return {
    idea,
    threads: {
      main: thRes.text,
      replies: thRes.replies && thRes.replies.length > 0 ? thRes.replies : [],
    },
    facebook: fbRes.text,
    instagram: {
      caption: igRes.text,
      carouselSlides,
      visualConcept:
        language === "ms"
          ? `Visual terang & bersih memaparkan ${product?.name || persona.businessName || "produk anda"} dalam situasi harian sebenar.`
          : `Clean natural-light visual featuring ${product?.name || persona.businessName || "your product"} in real daily use.`,
    },
    tiktok: {
      hook: tiktokHook,
      script: ttRes.text,
      shotList:
        language === "ms"
          ? [
              "0–3s: Close-up muka atau tangan mula kerja (teks besar di skrin).",
              "3–12s: Tunjuk masalah harian yang pelanggan biasa hadapi.",
              "12–24s: Demo ringkas produk/servis dalam pencahayaan terang.",
              "24–30s: Penutup mesra + ajak komen atau klik pautan profil.",
            ]
          : [
              "0–3s: Close-up opening hook with large on-screen headline.",
              "3–12s: Show the real everyday friction customers relate to.",
              "12–24s: Clear demonstration of your product/service in natural light.",
              "24–30s: Warm closing with clear next step.",
            ],
      caption: `${tiktokHook.slice(0, 120)}`,
    },
  };
}
