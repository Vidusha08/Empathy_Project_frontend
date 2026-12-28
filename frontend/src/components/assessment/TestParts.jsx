// src/components/assessment/TestParts.jsx
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { CRISIS_RESOURCES } from "../../utils/screeningData";
import "./Assessment.css";

export const Choice = ({ selected, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    className={`assessment-choice flex-1 min-w-[110px] px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all focus:outline-none ${
      selected
        ? "assessment-choice--selected text-white shadow-md"
        : "bg-white border-gray-200 text-gray-600"
    }`}
  >
    {children}
  </button>
);

export const Question = ({ number, text, options, value, onChange, invalid, stacked = false }) => {
  const { t } = useTranslation();
  return (
  <div className={`assessment-question rounded-2xl border-2 p-4 transition-colors ${invalid ? "border-red-300 bg-red-50" : "border-gray-100"}`}>
    <p className="text-sm font-semibold text-gray-800 mb-3">
      {number != null && <span className="assessment-question__num mr-1.5">{number}.</span>}
      {text}
    </p>
    <div className={stacked ? "flex flex-col gap-2" : "flex flex-wrap gap-2"}>
      {options.map((o) => (
        <Choice key={String(o.value)} selected={value === o.value} onClick={() => onChange(o.value)}>
          <span className={stacked ? "block text-left" : ""}>{o.label}</span>
        </Choice>
      ))}
    </div>
    {invalid && <p className="text-red-500 text-xs mt-2">⚠ {t("assessment.chooseAnswer")}</p>}
  </div>
  );
};

export const CrisisPanel = () => {
  const { t } = useTranslation();
  return (
  <div className="rounded-2xl border-2 border-rose-200 bg-rose-50 p-5 text-left">
    <p className="text-sm font-semibold text-rose-800 mb-3">{t("assessment.crisisHeading")}</p>
    <ul className="space-y-2">
      {CRISIS_RESOURCES.map((r, i) => (
        <li key={r.name} className="flex items-center justify-between gap-3 text-sm">
          <span className="text-gray-700">{t(`assessment.screening.crisisResources.${i}`, r.name)}</span>
          <a href={`tel:${r.contact.replace(/\s/g, "")}`} className="font-bold text-rose-700 hover:underline whitespace-nowrap">
            {r.contact}
          </a>
        </li>
      ))}
    </ul>
    <p className="text-xs text-gray-600 mt-3">
      {t("assessment.crisisFooter")}
    </p>
  </div>
  );
};

/**
 * Popup frame: gradient header, scrollable body, fixed footer.
 * `scrollKey` changes -> body scrolls back to the top (step / page change).
 */
export function ModalShell({ title, titleClassName = "", subtitle, progress, scrollKey, children, footer }) {
  const bodyRef = useRef(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [scrollKey]);

  return (
    <div className="assessment-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="assessment-modal w-full max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="assessment-modal__header px-6 md:px-10 pt-6 pb-5 text-white shrink-0">
          <h2 className={`text-xl md:text-2xl font-bold ${titleClassName}`}>{title}</h2>
          {subtitle && <p className="text-white/85 text-sm mt-1">{subtitle}</p>}
          {progress != null && (
            <div
              className="mt-3 h-2 rounded-full bg-white/20 overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.round(progress)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full bg-white rounded-full transition-all duration-500" style={{ width: `${Math.max(progress, 6)}%` }} />
            </div>
          )}
        </div>

        <div ref={bodyRef} className="flex-1 min-h-0 overflow-y-auto px-6 md:px-10 py-6 space-y-5">
          {children}
        </div>

        {footer && <div className="shrink-0 border-t border-gray-100 px-6 md:px-10 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export const primaryBtn =
  "assessment-btn-primary text-white font-bold px-8 py-3 rounded-xl focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed transition-all shadow-lg";
export const ghostBtn =
  "assessment-btn-ghost px-5 py-3 rounded-xl text-sm font-semibold disabled:opacity-0 transition-all";
export const plainBtn =
  "px-4 py-3 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-60 transition-all";