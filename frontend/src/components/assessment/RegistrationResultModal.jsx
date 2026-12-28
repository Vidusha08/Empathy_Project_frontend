// src/components/assessment/RegistrationResultModal.jsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../../store/authStore";
import { ModalShell, primaryBtn } from "./TestParts";
import SystemGuideModal from "./SystemGuideModal";

export default function RegistrationResultModal({ result }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [showGuide, setShowGuide] = useState(false);

  const tier = result?.tier === "amber" ? "amber" : "green";
  const title = t(`assessment.result.${tier}Title`);
  const body = t(`assessment.result.${tier}Body`);

  const enterApp = () => {
    if (result?.access_token) {
      localStorage.setItem("token", result.access_token);
      setAuth(result.student, result.access_token);
      navigate("/chat", { replace: true });
    } else {
      navigate("/login", { replace: true });
    }
  };

  const handleContinue = () => {
    if (result?.access_token) {
      setShowGuide(true);
    } else {
      navigate("/login", { replace: true });
    }
  };

  if (showGuide) {
    return (
      <SystemGuideModal
        onComplete={enterApp}
        onSkip={enterApp}
        onClose={enterApp}
      />
    );
  }

  return (
    <ModalShell
      title={title}
      titleClassName="text-center"
      scrollKey="result"
      footer={
        <button type="button" className={`${primaryBtn} w-full`} onClick={handleContinue}>
          {t("assessment.result.goToDashboard")}
        </button>
      }
    >
      <p className="text-sm text-gray-600 leading-relaxed">{body}</p>
    </ModalShell>
  );
}
