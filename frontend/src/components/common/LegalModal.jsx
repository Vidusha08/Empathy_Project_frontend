// src/components/common/LegalModal.jsx
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ModalShell, primaryBtn } from "../assessment/TestParts";

export default function LegalModal({ type, onClose }) {
  const { t } = useTranslation();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const section = type === "terms" ? "terms" : "privacy";
  const title = t(`legal.${section}.title`);
  const subtitle = t(`legal.${section}.subtitle`);
  const points = t(`legal.${section}.points`, { returnObjects: true }) || [];

  return (
    <div
      onClick={(e) => {
        if (e.target.classList?.contains("assessment-overlay")) onClose();
      }}
    >
      <ModalShell
        title={title}
        subtitle={subtitle}
        scrollKey={section}
        footer={
          <div className="flex justify-end">
            <button type="button" className={primaryBtn} onClick={onClose}>
              {t("common.close")}
            </button>
          </div>
        }
      >
        <ul className="space-y-3.5">
          {Array.isArray(points) &&
            points.map((item, idx) => (
              <li
                key={idx}
                className="rounded-2xl border border-gray-100 bg-gray-50/70 p-4"
              >
                <p className="text-sm font-semibold text-gray-800 mb-1">
                  {idx + 1}. {item.heading}
                </p>
                <p className="text-sm text-gray-600 leading-relaxed">
                  {item.body}
                </p>
              </li>
            ))}
        </ul>
      </ModalShell>
    </div>
  );
}

