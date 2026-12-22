import { useTranslation } from "react-i18next";
import { Globe } from "lucide-react";
import { SUPPORTED_LANGUAGES } from "../../i18n";

export default function LanguageSelector({ variant = "topbar", className = "" }) {
  const { i18n, t } = useTranslation();
  const currentLang = ["en", "si", "ta"].includes(i18n.language) ? i18n.language : "en";

  const handleChange = (event) => {
    const nextLang = event.target.value;
    void i18n.changeLanguage(nextLang);
  };

  if (variant === "pills") {
    return (
      <div
        className={`inline-flex flex-wrap items-center gap-2 ${className}`.trim()}
        role="group"
        aria-label={t("language.selectorLabel")}
      >
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isSelected = currentLang === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => void i18n.changeLanguage(lang.code)}
              aria-pressed={isSelected}
              data-testid={`lang-pill-${lang.code}`}
              className={`settings-choice ${isSelected ? "is-selected" : ""}`}
            >
              <Globe size={16} />
              <span>{lang.nativeLabel}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const baseSelectClass =
    variant === "public"
      ? "appearance-none bg-white/95 text-gray-800 border border-gray-200 rounded-xl pl-8 pr-7 py-1.5 text-xs sm:text-sm font-medium shadow-xs hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer"
      : variant === "light-on-dark"
      ? "appearance-none bg-white/15 text-white border border-white/30 backdrop-blur-sm rounded-xl pl-8 pr-7 py-1.5 text-xs sm:text-sm font-medium hover:bg-white/25 focus:outline-none focus:ring-2 focus:ring-white/60 cursor-pointer"
      : "appearance-none bg-[var(--app-surface-card)] text-[var(--app-text)] border border-[var(--app-border)] rounded-xl pl-8 pr-7 py-1.5 text-xs sm:text-sm font-medium hover:bg-[var(--app-surface-soft)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus-ring)] cursor-pointer";

  const iconClass =
    variant === "light-on-dark"
      ? "text-white/90"
      : variant === "public"
      ? "text-indigo-600"
      : "text-[var(--app-text-muted)]";

  return (
    <div className={`relative inline-flex items-center ${className}`.trim()}>
      <Globe
        size={15}
        aria-hidden="true"
        className={`pointer-events-none absolute left-2.5 ${iconClass}`}
      />
      <select
        value={currentLang}
        onChange={handleChange}
        aria-label={t("language.selectorLabel")}
        title={t("language.selectorLabel")}
        data-testid="language-selector"
        className={baseSelectClass}
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option
            key={lang.code}
            value={lang.code}
            className="bg-white text-gray-900"
          >
            {lang.nativeLabel}
          </option>
        ))}
      </select>
      <svg
        aria-hidden="true"
        className={`pointer-events-none absolute right-2 h-3.5 w-3.5 ${iconClass}`}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </div>
  );
}
