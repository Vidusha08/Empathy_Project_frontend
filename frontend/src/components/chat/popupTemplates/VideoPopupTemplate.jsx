import PopupTemplateShell from "./PopupTemplateShell";
import { POPUP_TEMPLATE_CATEGORIES } from "./popupTemplateResolver";

export default function VideoPopupTemplate({ isSubmitting, onClose, header, children }) {
  return (
    <PopupTemplateShell
      templateCategory={POPUP_TEMPLATE_CATEGORIES.VIDEO}
      modalClassName="activity-popup-modal--video"
      isSubmitting={isSubmitting}
      onClose={onClose}
      header={header}
    >
      {children}
    </PopupTemplateShell>
  );
}
