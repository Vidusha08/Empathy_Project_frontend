import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { detectActivityRendererType } from "../../utils/embeddedActivityMeta";
import { getActivityId } from "../../utils/activityPreview";
import ActivityRunner from "../content/ActivityRunner";
import PreviewPopupHeader from "../content/PreviewPopupHeader";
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
  continueLabel,
  savedReflection = "",
  quizScore = null,
  onSubmit,
  onInterruptToChat,
  onClose,
}) {
  const { t } = useTranslation();
  const resolvedContinueLabel = continueLabel || t("common.continue");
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
      <div className="activity-popup-modal flex flex-col rounded-2xl border border-gray-200 bg-white shadow-xl overflow-hidden font-sans">
        <PreviewPopupHeader
          activity={activity}
          isLoading={isLoading}
          isCompleted={isCompleted}
          headingAs="h2"
          headingId="activity-modal-title"
          className="activity-popup-modal__header"
          actions={
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => !isSubmitting && onClose?.()}
                disabled={isSubmitting}
                aria-label={isLearningContent ? t("content.closeContent") : t("content.closeActivity")}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-white/80 hover:text-gray-700 transition-colors disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>
          }
        />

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
            continueLabel={resolvedContinueLabel}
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
