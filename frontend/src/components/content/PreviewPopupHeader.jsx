import { BookOpen, CheckCircle2, Clock, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  detectActivityRendererType,
  getStandardizedPreviewHeaderInfo,
} from "../../utils/embeddedActivityMeta";

/**
 * Standardized header for all SEEK Learning content preview popups and preview pages.
 * Renders:
 *   Line 1: Content Category · Content Type (plus optional duration & completion badge)
 *   Line 2: Skill [Skill Number] | [Skill Name]
 *   Line 3: Objective [Objective Number] | [Complete Objective Title]
 */
export default function PreviewPopupHeader({
  activity,
  isLoading = false,
  isCompleted = false,
  headingAs = "h2",
  headingId,
  className = "",
  actions = null,
}) {
  const { t } = useTranslation();
  const rendererType = detectActivityRendererType(activity);
  const isLearningContent = rendererType === "learning_content";
  const {
    categoryTypeLabel,
    skillLine,
    objectiveLine,
    fallbackTitle,
  } = getStandardizedPreviewHeaderInfo(activity, { isLoading, rendererType });

  const primaryLine = skillLine || objectiveLine || fallbackTitle;
  const secondaryLine = skillLine ? objectiveLine : "";
  const HeadingTag = headingAs === "h1" ? "h1" : "h2";
  const headingSizeClass = headingAs === "h1" ? "text-lg" : "text-base";

  return (
    <div
      className={`shrink-0 flex items-start justify-between gap-3 border-b border-gray-100 bg-emerald-50/70 px-4 py-3.5 sm:px-6 sm:py-4 ${className}`.trim()}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-xs">
          {isLearningContent ? <BookOpen size={16} /> : <Play size={16} />}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
              {categoryTypeLabel}
            </span>
            {activity?.duration && (
              <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                <Clock size={11} />
                {activity.duration}
              </span>
            )}
            {isCompleted && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                <CheckCircle2 size={11} />
                {t("common.completed")}
              </span>
            )}
          </div>
          <HeadingTag
            id={headingId}
            className={`mt-0.5 ${headingSizeClass} font-semibold text-gray-900`}
          >
            {primaryLine}
          </HeadingTag>
          {secondaryLine && (
            <p className="mt-0.5 text-xs font-medium text-gray-600">
              {secondaryLine}
            </p>
          )}
        </div>
      </div>
      {actions}
    </div>
  );
}
