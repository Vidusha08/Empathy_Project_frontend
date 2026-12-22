import PopupTemplateShell from "./PopupTemplateShell";
import { POPUP_TEMPLATE_CATEGORIES } from "./popupTemplateResolver";

export default function ActivityPopupTemplate({ isSubmitting, onClose, header, children }) {
  return (
    <PopupTemplateShell
      templateCategory={POPUP_TEMPLATE_CATEGORIES.ACTIVITY}
      modalClassName="activity-popup-modal--activity"
      isSubmitting={isSubmitting}
      onClose={onClose}
      header={header}
    >
      {children}
    </PopupTemplateShell>
  );
}
