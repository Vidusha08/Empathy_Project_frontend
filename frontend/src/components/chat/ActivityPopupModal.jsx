import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, X } from "lucide-react";
import { detectActivityRendererType } from "../../utils/embeddedActivityMeta";
import {
  buildActivityPreviewUrl,
  getActivityId,
  saveActivityPreviewSnapshot,
} from "../../utils/activityPreview";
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
              {previewUrl && (
                <button
                  type="button"
                  onClick={handleOpenInNewTab}
                  title="Open in New Tab"
                  aria-label="Open in New Tab"
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-white/80 hover:text-emerald-700 transition-colors"
                >
                  <ExternalLink size={17} />
                </button>
              )}
              <button
                type="button"
                onClick={() => !isSubmitting && onClose?.()}
                disabled={isSubmitting}
                aria-label={isLearningContent ? "Close content" : "Close activity"}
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
