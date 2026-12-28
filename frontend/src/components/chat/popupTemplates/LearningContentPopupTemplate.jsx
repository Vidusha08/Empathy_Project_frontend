import PopupTemplateShell from "./PopupTemplateShell";
import { POPUP_TEMPLATE_CATEGORIES } from "./popupTemplateResolver";

export default function LearningContentPopupTemplate({ isSubmitting, onClose, header, children }) {
  return (
    <PopupTemplateShell
      templateCategory={POPUP_TEMPLATE_CATEGORIES.LEARNING_CONTENT}
      modalClassName="activity-popup-modal--learning-content"
      isSubmitting={isSubmitting}
      onClose={onClose}
      header={header}
    >
      {children}
    </PopupTemplateShell>
  );
}
