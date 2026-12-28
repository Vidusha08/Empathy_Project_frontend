// src/components/assessment/SystemGuideModal.jsx
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  Sparkles,
  BookOpen,
  History,
  LifeBuoy,
  Settings,
  Check,
  ChevronLeft,
  ChevronRight,
  X,
  ZoomIn,
  Compass,
} from "lucide-react";
import { SUPPORTED_LANGUAGES } from "../../i18n";

import dashboardImg from "../../assets/images/guide/guide-dashboard.jpg";
import chatImg from "../../assets/images/guide/guide-chat.jpg";
import skillsImg from "../../assets/images/guide/guide-skills.jpg";
import historyImg from "../../assets/images/guide/guide-history.jpg";
import supportImg from "../../assets/images/guide/guide-support.jpg";
import settingsImg from "../../assets/images/guide/guide-settings.jpg";

import "./SystemGuideModal.css";

const GUIDE_STEPS = [
  {
    key: "dashboard",
    route: "empathyguru / dashboard",
    image: dashboardImg,
    icon: LayoutDashboard,
    accent: "#6366f1",
    softBg: "#eef2ff",
  },
  {
    key: "chat",
    route: "empathyguru / chat",
    image: chatImg,
    icon: Sparkles,
    accent: "#9333ea",
    softBg: "#f3e8ff",
  },
  {
    key: "skills",
    route: "empathyguru / content",
    image: skillsImg,
    icon: BookOpen,
    accent: "#0ea5e9",
    softBg: "#e0f2fe",
  },
  {
    key: "history",
    route: "empathyguru / history",
    image: historyImg,
    icon: History,
    accent: "#8b5cf6",
    softBg: "#ede9fe",
  },
  {
    key: "support",
    route: "empathyguru / support",
    image: supportImg,
    icon: LifeBuoy,
    accent: "#ec4899",
    softBg: "#fce7f3",
  },
  {
    key: "settings",
    route: "empathyguru / settings",
    image: settingsImg,
    icon: Settings,
    accent: "#14b8a6",
    softBg: "#ccfbf1",
  },
];

export default function SystemGuideModal({ onComplete, onSkip, onClose }) {
  const { t, i18n } = useTranslation();
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [zoomedImage, setZoomedImage] = useState(null);

  const currentLang = ["en", "si", "ta"].includes(i18n.language) ? i18n.language : "en";
  const total = GUIDE_STEPS.length;
  const step = GUIDE_STEPS[stepIndex];
  const Icon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === total - 1;
  const progress = ((stepIndex + 1) / total) * 100;

  // Preload screenshots so stepping between slides is instant
  useEffect(() => {
    GUIDE_STEPS.forEach((item) => {
      const img = new Image();
      img.src = item.image;
    });
  }, []);

  const goTo = (nextIdx) => {
    const clamped = Math.max(0, Math.min(total - 1, nextIdx));
    if (clamped === stepIndex) return;
    setDirection(clamped > stepIndex ? 1 : -1);
    setStepIndex(clamped);
  };

  const handleNext = () => {
    if (isLast) {
      onComplete?.();
    } else {
      goTo(stepIndex + 1);
    }
  };

  const handleBack = () => {
    if (!isFirst) {
      goTo(stepIndex - 1);
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (zoomedImage) {
          setZoomedImage(null);
        } else {
          onClose?.();
        }
      } else if (!zoomedImage && e.key === "ArrowRight") {
        if (stepIndex < total - 1) {
          setDirection(1);
          setStepIndex((i) => Math.min(total - 1, i + 1));
        }
      } else if (!zoomedImage && e.key === "ArrowLeft") {
        if (stepIndex > 0) {
          setDirection(-1);
          setStepIndex((i) => Math.max(0, i - 1));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stepIndex, total, zoomedImage, onClose]);

  const baseKey = `assessment.guide.steps.${step.key}`;
  const highlights = [
    t(`${baseKey}.highlight1`),
    t(`${baseKey}.highlight2`),
    t(`${baseKey}.highlight3`),
  ];

  const slideVariants = {
    enter: (dir) => ({ opacity: 0, x: dir > 0 ? 28 : -28 }),
    center: { opacity: 1, x: 0 },
    exit: (dir) => ({ opacity: 0, x: dir > 0 ? -28 : 28 }),
  };

  return (
    <>
      <div
        className="sgm-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={t("assessment.guide.title")}
        data-testid="system-guide-modal"
      >
        <motion.div
          className="sgm-modal"
          initial={{ opacity: 0, scale: 0.95, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Header */}
          <div className="sgm-header">
            <div className="sgm-header-top">
              <div className="sgm-header-left">
                <span className="sgm-badge">
                  <Compass size={13} aria-hidden="true" />
                  {t("assessment.guide.badge")}
                </span>
                <h2 className="sgm-title">{t("assessment.guide.title")}</h2>
              </div>

              <div className="sgm-header-actions">
                <div
                  className="sgm-lang-switch"
                  role="group"
                  aria-label={t("language.selectorLabel")}
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => void i18n.changeLanguage(lang.code)}
                      aria-pressed={currentLang === lang.code}
                      data-testid={`guide-lang-${lang.code}`}
                      className={`sgm-lang-btn ${currentLang === lang.code ? "is-active" : ""}`}
                    >
                      {lang.shortLabel}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="sgm-close-btn"
                  aria-label={t("assessment.guide.closeLabel")}
                  title={t("assessment.guide.closeLabel")}
                  data-testid="guide-close-btn"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div
              className="sgm-progress-track"
              role="progressbar"
              aria-valuenow={Math.round(progress)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="sgm-progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>

          {/* Slide Body */}
          <div className="sgm-body">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={step.key}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="sgm-slide"
              >
                {/* Real system screenshot */}
                <div className="sgm-media-col">
                  <div className="sgm-browser-frame">
                    <div className="sgm-browser-bar">
                      <div className="sgm-browser-dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </div>
                      <span className="sgm-browser-url">{step.route}</span>
                      <span style={{ width: 32 }} aria-hidden="true" />
                    </div>
                    <button
                      type="button"
                      className="sgm-frame-btn"
                      onClick={() =>
                        setZoomedImage({
                          src: step.image,
                          alt: t(`${baseKey}.imageAlt`),
                        })
                      }
                      aria-label={t("assessment.guide.zoomHint")}
                      data-testid="guide-zoom-trigger"
                    >
                      <img
                        src={step.image}
                        alt={t(`${baseKey}.imageAlt`)}
                        className="sgm-screenshot"
                      />
                      <span className="sgm-zoom-pill" aria-hidden="true">
                        <ZoomIn size={14} />
                      </span>
                    </button>
                  </div>

                  <div className="sgm-step-meta">
                    <span>
                      {t("assessment.guide.stepCounter", {
                        current: stepIndex + 1,
                        total,
                      })}
                    </span>
                    <button
                      type="button"
                      className="sgm-zoom-link"
                      onClick={() =>
                        setZoomedImage({
                          src: step.image,
                          alt: t(`${baseKey}.imageAlt`),
                        })
                      }
                    >
                      <ZoomIn size={13} aria-hidden="true" />
                      {t("assessment.guide.zoomHint")}
                    </button>
                  </div>
                </div>

                {/* Guide explanation */}
                <div className="sgm-info-col">
                  <div className="sgm-tag-row">
                    <span
                      className="sgm-icon-badge"
                      style={{ background: step.softBg, color: step.accent }}
                    >
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span className="sgm-tag" style={{ color: step.accent }}>
                      {t(`${baseKey}.tag`)}
                    </span>
                  </div>

                  <h3 className="sgm-slide-title">{t(`${baseKey}.title`)}</h3>
                  <p className="sgm-slide-desc">{t(`${baseKey}.description`)}</p>

                  <ul className="sgm-highlights">
                    {highlights.map((text, idx) => (
                      <li key={idx} className="sgm-highlight-item">
                        <span
                          className="sgm-highlight-icon"
                          style={{ background: step.accent }}
                        >
                          <Check size={12} strokeWidth={3} aria-hidden="true" />
                        </span>
                        <span>{text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="sgm-footer">
            <div className="sgm-footer-left">
              <button
                type="button"
                className="sgm-btn sgm-btn-skip"
                onClick={onSkip}
                data-testid="guide-skip-btn"
              >
                {t("assessment.guide.skip")}
              </button>

              <div className="sgm-dots" role="tablist" aria-label={t("assessment.guide.badge")}>
                {GUIDE_STEPS.map((item, idx) => {
                  const isActive = idx === stepIndex;
                  const isDone = idx < stepIndex;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={t("assessment.guide.stepCounter", {
                        current: idx + 1,
                        total,
                      })}
                      className={`sgm-dot ${isActive ? "is-active" : isDone ? "is-done" : ""}`}
                      onClick={() => goTo(idx)}
                      data-testid={`guide-dot-${idx}`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="sgm-footer-right">
              {!isFirst && (
                <button
                  type="button"
                  className="sgm-btn sgm-btn-back"
                  onClick={handleBack}
                  data-testid="guide-back-btn"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  {t("assessment.guide.back")}
                </button>
              )}

              <button
                type="button"
                className="sgm-btn sgm-btn-primary"
                onClick={handleNext}
                data-testid={isLast ? "guide-finish-btn" : "guide-next-btn"}
              >
                {isLast ? (
                  <>
                    <Sparkles size={16} aria-hidden="true" />
                    {t("assessment.guide.startChatting")}
                  </>
                ) : (
                  <>
                    {t("assessment.guide.next")}
                    <ChevronRight size={16} aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Full-size screenshot zoom lightbox */}
      <AnimatePresence>
        {zoomedImage && (
          <motion.div
            className="sgm-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomedImage(null)}
            role="dialog"
            aria-modal="true"
            aria-label={zoomedImage.alt}
          >
            <div className="sgm-lightbox-inner" onClick={(e) => e.stopPropagation()}>
              <img src={zoomedImage.src} alt={zoomedImage.alt} className="sgm-lightbox-img" />
              <button
                type="button"
                className="sgm-lightbox-close"
                onClick={() => setZoomedImage(null)}
                aria-label={t("assessment.guide.closeZoom")}
              >
                <X size={20} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
