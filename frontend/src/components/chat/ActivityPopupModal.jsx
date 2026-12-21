import { useEffect } from "react";
import { createPortal } from "react-dom";
import { BookOpen, CheckCircle2, Clock, ExternalLink, Play, X } from "lucide-react";
import {
  detectActivityRendererType,
  getPersonalPracticeSubtype,
  getUserFacingActivityType,
  isPersonalPractice,
} from "../../utils/embeddedActivityMeta";
import {
  buildActivityPreviewUrl,
  getActivityId,
  saveActivityPreviewSnapshot,
} from "../../utils/activityPreview";
import ActivityRunner from "../content/ActivityRunner";
import "../../pages/ContentPage.css";

export default function ActivityPopupModal(props) {
  const { isOpen, activity, isLoading = false, loadError = "" } = props;
  const activityId = getActivityId(activity);
  if (!isOpen || (!activity && !isLoading && !loadError)) return null;
  return <ActivityPopupModalContent key={`${activityId || "empty"}-${isOpen ? "open" : "closed"}`} {...props} />;
}

function ActivityPopupModalContent({
  isOpen,
  activity,
  isLoading = false,
  loadError = "",
  isCompleted = false,
  isSubmitting = false,
  submitError = "",
  continueLabel = "Continue",
  savedReflection = "",
  quizScore = null,
  onSubmit,
  onInterruptToChat,
  onClose,
}) {
  const activityId = getActivityId(activity);
  const rendererType = detectActivityRendererType(activity);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = typeof document !== "undefined" ? document.body.style.overflow : "";
    if (typeof document !== "undefined") {
      document.body.style.overflow = "hidden";
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose?.();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (typeof document !== "undefined") {
        document.body.style.overflow = previousOverflow;
      }
    };
  }, [isOpen, isSubmitting, onClose]);

  const isLearningContent = rendererType === "learning_content";
  const title = activity?.title && activity.title !== "No activity selected"
    ? activity.title
    : isLoading
      ? isLearningContent
        ? "Loading content..."
        : "Loading activity..."
      : isLearningContent
        ? "Learning Content"
        : "Activity";
  const activityMode = activity?.interaction_type
    || (activity?.type === "reflection" ? "reflective" : "practical");
  const personalPractice = isPersonalPractice(activity);
  const practiceSubtype = personalPractice ? getPersonalPracticeSubtype(activity) : "";
  const badge = isLearningContent
    ? "Learning Content"
    : rendererType === "video"
      ? "Video"
      : rendererType === "quiz"
        ? "Quiz"
        : personalPractice
          ? `Personal Practice · ${practiceSubtype}`
          : getUserFacingActivityType(activity, activityMode === "reflective" ? "Reflection" : "Try this");

  const previewUrl = !isLearningContent && !isLoading && !loadError && activityId
    ? buildActivityPreviewUrl(activity, { activityId })
    : "";

  const handleOpenInNewTab = () => {
    if (!previewUrl) return;
    saveActivityPreviewSnapshot(activityId, {
      activity,
      skillId: activity?.skill_id || activity?.chapter_id || "",
      objectiveId: activity?.objective_id || "",
      itemType: activity?.type || activity?.item_type || "",
      isCompleted,
      savedReflection,
      quizScore,
    });
    if (typeof window !== "undefined" && typeof window.open === "function") {
      window.open(previewUrl, "_blank", "noopener,noreferrer");
    }
  };

  const modalContent = (
    <div
      className="activity-popup-backdrop fixed inset-0 z-[1200] flex items-center justify-center bg-black/45 p-2 sm:p-4 lg:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose?.();
        }
      }}
    >
      <div
        className="activity-popup-modal flex flex-col rounded-2xl border bg-white shadow-xl overflow-hidden font-sans"
        style={{ borderColor: "color-mix(in srgb, var(--app-accent, #9333ea) 25%, #e5e7eb)" }}
      >
        <div
          className="activity-popup-modal__header shrink-0 flex items-start justify-between gap-3 border-b px-4 py-3.5 sm:px-6 sm:py-4"
          style={{
            background: "color-mix(in srgb, var(--app-accent, #9333ea) 10%, #ffffff)",
            borderColor: "color-mix(in srgb, var(--app-accent, #9333ea) 20%, #e5e7eb)",
          }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs"
              style={{ color: "var(--app-accent, #9333ea)" }}
            >
              {isLearningContent ? <BookOpen size={16} /> : <Play size={16} />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="text-[11px] font-semibold uppercase tracking-wide"
                  style={{ color: "var(--app-accent, #9333ea)" }}
                >
                  {badge}
                </span>
                {activity?.duration && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                    <Clock size={11} />
                    {activity.duration}
                  </span>
                )}
                {isCompleted && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      background: "var(--app-accent-subtle, rgba(147, 51, 234, 0.14))",
                      color: "var(--app-accent, #9333ea)",
                    }}
                  >
                    <CheckCircle2 size={11} />
                    Completed
                  </span>
                )}
              </div>
              <h2
                id="activity-modal-title"
                className="mt-0.5 text-base font-semibold text-gray-900"
              >
                {title}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {previewUrl && (
              <button
                type="button"
                onClick={handleOpenInNewTab}
                title="Open in New Tab"
                aria-label="Open in New Tab"
                className="activity-popup-modal__icon-btn rounded-lg p-1.5 text-gray-500 transition-colors"
              >
                <ExternalLink size={17} />
              </button>
            )}
            <button
              type="button"
              onClick={() => !isSubmitting && onClose?.()}
              disabled={isSubmitting}
              aria-label={isLearningContent ? "Close content" : "Close activity"}
              className="activity-popup-modal__icon-btn rounded-lg p-1.5 text-gray-500 transition-colors disabled:opacity-50"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div
          className={`activity-popup-modal__body flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-4 ${
            rendererType === "video" ? "px-4 py-4 sm:px-6 sm:py-5" : "p-0"
          }`}
        >
          <ActivityRunner
            activity={activity}
            isLoading={isLoading}
            loadError={loadError}
            isCompleted={isCompleted}
            isSubmitting={isSubmitting}
            submitError={submitError}
            continueLabel={continueLabel}
            savedReflection={savedReflection}
            quizScore={quizScore}
            onSubmit={onSubmit}
            onInterruptToChat={onInterruptToChat}
            onClose={onClose}
          />
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
}
