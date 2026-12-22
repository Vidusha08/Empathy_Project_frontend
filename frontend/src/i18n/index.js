import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json" with { type: "json" };
import si from "./locales/si.json" with { type: "json" };
import ta from "./locales/ta.json" with { type: "json" };

export const LANGUAGE_STORAGE_KEY = "app-language";
export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", nativeLabel: "English", shortLabel: "EN" },
  { code: "si", label: "Sinhala", nativeLabel: "සිංහල", shortLabel: "සිං" },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்", shortLabel: "த" },
];

function getInitialLanguage() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved && ["en", "si", "ta"].includes(saved)) {
        return saved;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return "en";
}

const initialLanguage = getInitialLanguage();

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      si: { translation: si },
      ta: { translation: ta },
    },
    lng: initialLanguage,
    fallbackLng: "en",
    interpolation: {
      escapeValue: false, // React already escapes values
    },
    react: {
      useSuspense: false,
    },
  });

if (typeof document !== "undefined") {
  document.documentElement.lang = initialLanguage;
}

i18n.on("languageChanged", (lng) => {
  const normalized = ["en", "si", "ta"].includes(lng) ? lng : "en";
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage access errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = normalized;
  }
});

export default i18n;
