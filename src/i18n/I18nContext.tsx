import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LanguageCode } from "../types";
import { TRANSLATIONS, TranslationSet } from "./translations";

const LANG_KEY = "skriva_mobile_lang_v1";

interface I18nContextValue {
  lang: LanguageCode;
  t: TranslationSet;
  setLang: (lang: LanguageCode) => void;
  toggleLang: () => void;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "ms",
  t: TRANSLATIONS.ms,
  setLang: () => {},
  toggleLang: () => {},
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>("ms");

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY)
      .then((saved) => {
        if (saved === "ms" || saved === "en") setLangState(saved);
      })
      .catch(() => {});
  }, []);

  const setLang = (next: LanguageCode) => {
    setLangState(next);
    AsyncStorage.setItem(LANG_KEY, next).catch(() => {});
  };

  const toggleLang = () => setLang(lang === "ms" ? "en" : "ms");

  const value = useMemo(
    () => ({
      lang,
      t: TRANSLATIONS[lang],
      setLang,
      toggleLang,
    }),
    [lang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
