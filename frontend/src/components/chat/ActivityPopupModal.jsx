import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { detectActivityRendererType } from "../../utils/embeddedActivityMeta";
import { getActivityId } from "../../utils/activityPreview";
import ActivityRunner from "../content/ActivityRunner";
import PreviewPopupHeader from "../content/PreviewPopupHeader";
import "../../pages/ContentPage.css";
import {
  getPopupTemplateComponent,
  resolvePopupTemplateCategory,
} from "./popupTemplates";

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
  const rendererType = detectActivityRendererType(activity);
  const templateCategory = resolvePopupTemplateCategory(activity);
  const PopupTemplate = getPopupTemplateComponent(templateCategory);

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

  const header = (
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
  );

  const modalContent = (
    <PopupTemplate
      activity={activity}
      isSubmitting={isSubmitting}
      onClose={onClose}
      header={header}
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
    </PopupTemplate>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
}
