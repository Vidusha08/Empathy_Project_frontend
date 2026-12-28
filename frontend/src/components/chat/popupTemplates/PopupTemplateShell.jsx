import "./PopupTemplates.css";

export default function PopupTemplateShell({
  templateCategory,
  modalClassName = "",
  bodyClassName = "",
  isSubmitting = false,
  onClose,
  header,
  children,
}) {
  return (
    <div
      className="activity-popup-backdrop fixed inset-0 z-[1200] flex items-center justify-center bg-black/45 backdrop-blur-xs"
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
        className={`activity-popup-modal flex flex-col rounded-2xl border border-gray-200 bg-white shadow-xl overflow-hidden font-sans ${modalClassName}`.trim()}
        data-popup-template={templateCategory}
      >
        {header}
        <div
          className={`activity-popup-modal__body flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-4 ${bodyClassName}`.trim()}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
