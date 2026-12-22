import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  HelpCircle,
  Sparkles,
  X,
} from "lucide-react";
import {
  SKILL8_HTML_ACTIVITY_IDS,
  resolveHtmlActivityUrl,
} from "../../utils/activityPreview";
import { MultiBucketDragDropActivity } from "./EmbeddedActivities";
import { normalizeEmbeddedActivity } from "../../utils/embeddedActivityMeta";
import { ambientSoundManager } from "../../theme/ambientSoundManager";
import { useSettingsStore } from "../../store/settingsStore";
import "./CompassionInAction.css";

export { SKILL8_HTML_ACTIVITY_IDS };

export function Skill8HtmlActivityFrame({
  activity,
  activityId: propActivityId,
  completed = false,
  completing = false,
  onComplete,
}) {
  const activityId =
    propActivityId || activity?.item_id || activity?.activity_id || "";
  const theme = useSettingsStore((state) => state.theme);
  const completionRequested = useRef(false);
  const iframeRef = useRef(null);
  const mediaCleanupRef = useRef(() => {});
  const iframeVideoSourceId = activityId ? `iframe-video:${activityId}` : null;

  const syncIframeTheme = (rootIframe) => {
    if (!rootIframe || typeof document === "undefined") return;
    try {
      const doc = rootIframe.contentDocument;
      if (!doc?.documentElement) return;
      const inPopup = Boolean(
        rootIframe.closest?.(".activity-popup-modal, .skill8-activity-modal")
      );
      if (inPopup) {
        doc.documentElement.dataset.inPopup = "true";
      } else {
        delete doc.documentElement.dataset.inPopup;
      }
      const parentStyle = getComputedStyle(document.documentElement);
      const accent = parentStyle.getPropertyValue("--app-accent").trim();
      const accentHover = parentStyle.getPropertyValue("--app-accent-hover").trim();
      if (accent) {
        doc.documentElement.style.setProperty("--act-primary", accent);
        doc.documentElement.style.setProperty("--act-primary-hover", accentHover || accent);
        doc.documentElement.style.setProperty(
          "--act-primary-soft",
          `color-mix(in srgb, ${accent} 10%, #ffffff)`
        );
        doc.documentElement.style.setProperty(
          "--act-primary-border",
          `color-mix(in srgb, ${accent} 30%, #ffffff)`
        );
      }
    } catch {
      // Cross-origin iframe
    }
  };

  useEffect(() => {
    syncIframeTheme(iframeRef.current);
  }, [theme, activityId]);

  const attachMediaListeners = (rootIframe) => {
    mediaCleanupRef.current();
    if (!rootIframe || !iframeVideoSourceId) return;

    const cleanups = [];
    const attachedDocs = new WeakSet();

    const handleVideoPlay = (event) => {
      if (event.target?.tagName === "VIDEO") {
        ambientSoundManager.suspendForVideo(iframeVideoSourceId);
      }
    };

    const handleVideoEnded = (event) => {
      if (event.target?.tagName === "VIDEO") {
        ambientSoundManager.resumeAfterVideo(iframeVideoSourceId);
      }
    };

    const bindDocument = (doc) => {
      if (!doc || attachedDocs.has(doc)) return;
      attachedDocs.add(doc);

      doc.addEventListener("play", handleVideoPlay, true);
      doc.addEventListener("ended", handleVideoEnded, true);
      cleanups.push(() => {
        try {
          doc.removeEventListener("play", handleVideoPlay, true);
          doc.removeEventListener("ended", handleVideoEnded, true);
        } catch {
          // Ignore detached iframe document errors
        }
      });

      const bindNestedIframe = (nestedIframe) => {
        if (!nestedIframe) return;
        const onNestedLoad = () => {
          try {
            if (nestedIframe.contentDocument) {
              bindDocument(nestedIframe.contentDocument);
            }
          } catch {
            // Cross-origin iframe
          }
        };
        nestedIframe.addEventListener("load", onNestedLoad);
        cleanups.push(() => {
          try {
            nestedIframe.removeEventListener("load", onNestedLoad);
          } catch {
            // Ignore detached iframe errors
          }
        });
        onNestedLoad();
      };

      doc.querySelectorAll("iframe").forEach(bindNestedIframe);

      if (typeof MutationObserver !== "undefined" && doc.documentElement) {
        const observer = new MutationObserver((mutations) => {
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
              if (node?.nodeType !== 1) continue;
              if (node.tagName === "IFRAME") {
                bindNestedIframe(node);
              } else if (typeof node.querySelectorAll === "function") {
                node.querySelectorAll("iframe").forEach(bindNestedIframe);
              }
            }
          }
        });
        observer.observe(doc.documentElement, { childList: true, subtree: true });
        cleanups.push(() => observer.disconnect());
      }
    };

    try {
      if (rootIframe.contentDocument) {
        bindDocument(rootIframe.contentDocument);
      }
    } catch {
      // Cross-origin iframe
    }

    mediaCleanupRef.current = () => {
      cleanups.forEach((fn) => fn());
      cleanups.length = 0;
    };
  };

  useEffect(() => {
    return () => {
      mediaCleanupRef.current();
      if (iframeVideoSourceId) {
        ambientSoundManager.resumeAfterVideo(iframeVideoSourceId);
      }
    };
  }, [iframeVideoSourceId]);

  useEffect(() => {
    completionRequested.current = false;
  }, [activityId]);

  useEffect(() => {
    if (!activityId) return undefined;
    const triggerComplete = (evidencePayload) => {
      if (completed || completing || completionRequested.current) return;
      if (!evidencePayload || typeof evidencePayload !== "object" || Array.isArray(evidencePayload)) return;
      completionRequested.current = true;
      const request = onComplete?.(activityId, "activity", evidencePayload);
      if (request && typeof request.then === "function") {
        request.then((saved) => {
          if (saved === false) completionRequested.current = false;
        });
      }
    };

    const handleMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (
        data?.type === "SKILL8_ACTIVITY_COMPLETE" &&
        data?.itemId === activityId
      ) {
        const evidence =
          data.completionEvidencePayload &&
          typeof data.completionEvidencePayload === "object" &&
          !Array.isArray(data.completionEvidencePayload)
            ? data.completionEvidencePayload
            : { completed: true, source: "html_activity" };
        triggerComplete(evidence);
      }
    };
    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [activityId, completed, completing, onComplete]);

  if (!activityId) return null;

  const iframeSrc = resolveHtmlActivityUrl(activity, activityId);

  return (
    <div className="skill8-iframe-wrap" data-testid={`skill8-iframe-${activityId}`}>
      <iframe
        ref={iframeRef}
        src={iframeSrc}
        title={activity?.title || activityId}
        className="skill8-activity-iframe"
        allowFullScreen
        onLoad={() => {
          syncIframeTheme(iframeRef.current);
          attachMediaListeners(iframeRef.current);
        }}
      />
      {(completed || completing) && (
        <div className="skill8-iframe-status">
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{completing ? "Saving progress..." : "Completed"}</span>
        </div>
      )}
    </div>
  );
}

export default function CompassionInActionSection({
  dragDropActivity,
  mcqActivity,
  completedIds,
  completingId,
  onComplete,
}) {
  const dragDropId = dragDropActivity?.item_id || "Activity_08_02";
  const mcqId = mcqActivity?.item_id || "Video-Based_Activity_08_03";
  const dragDropDone = completedIds?.has(dragDropId) || false;
  const mcqDone = completedIds?.has(mcqId) || false;
  const completedCount = (dragDropDone ? 1 : 0) + (mcqDone ? 1 : 0);
  const normalizedDragDrop = normalizeEmbeddedActivity(dragDropActivity);
  const hasCanonicalDragDrop = Array.isArray(normalizedDragDrop?.items)
    && Array.isArray(normalizedDragDrop?.buckets);

  return (
    <section
      className="compassion-activity-section"
      aria-label="Understanding Compassion in Action"
    >
      <header className="compassion-activity-section__header">
        <div>
          <p className="compassion-activity-section__eyebrow">
            {dragDropActivity?.display_category ||
              mcqActivity?.display_category ||
              "Video-Based Activity"}
          </p>
          <div className="compassion-activity-section__title-row">
            <span className="compassion-activity-section__icon" aria-hidden="true">
              <HeartHandshake size={20} />
            </span>
            <h4>Understanding Compassion in Action</h4>
          </div>
          <p className="compassion-activity-section__subtitle">
            Learn how to recognise suffering, show empathic concern, and take compassionate
            action while maintaining healthy boundaries.
          </p>
        </div>
        <span
          className={`compassion-activity-section__progress-pill ${
            completedCount === 2 ? "is-all-done" : ""
          }`}
        >
          {completedCount === 2 && <CheckCircle2 size={14} aria-hidden="true" />}
          {completedCount} of 2 completed
        </span>
      </header>

      {dragDropActivity && (
        hasCanonicalDragDrop ? (
          <MultiBucketDragDropActivity
            activity={normalizedDragDrop}
            completed={dragDropDone}
            completing={completingId === dragDropId}
            onComplete={onComplete}
          />
        ) : (
          <Skill8HtmlActivityFrame
            activity={dragDropActivity}
            activityId={dragDropId}
            completed={dragDropDone}
            completing={completingId === dragDropId}
            onComplete={onComplete}
          />
        )
      )}

      {mcqActivity && (
        <Skill8HtmlActivityFrame
          activity={mcqActivity}
          activityId={mcqId}
          completed={mcqDone}
          completing={completingId === mcqId}
          onComplete={onComplete}
        />
      )}
    </section>
  );
}

export function PostVideoRecommendations({
  recommendations = [],
  justCompletedVideo = false,
  videoTitle = "Kind and Firm",
  onStartActivity,
}) {
  if (!Array.isArray(recommendations) || recommendations.length === 0) {
    return null;
  }

  return (
    <section
      className="post-video-recommendations"
      data-testid="skill8-post-video-recommendations"
      aria-label={`Recommended activities based on ${videoTitle} video`}
    >
      <div className="post-video-recommendations__header">
        <div>
          <p className="post-video-recommendations__eyebrow">
            {justCompletedVideo
              ? "Video Completed • Recommended Next"
              : `Based on ${videoTitle}`}
          </p>
          <h4 className="post-video-recommendations__title">
            Practice What You Just Watched
          </h4>
          <p className="post-video-recommendations__subtitle">
            These activities are based on the &ldquo;{videoTitle}&rdquo; video
            you just watched. Choose an activity to start practicing.
          </p>
        </div>
      </div>

      <div className="post-video-recommendations__grid">
        {recommendations.map((rec) => {
          const isReflection = rec.itemType === "reflection";
          const actionLabel = isReflection
            ? (rec.completed ? "Review Reflection" : "Open Reflection")
            : (rec.completed ? "Review Activity" : "Start Activity");
          return (
            <article
              key={rec.activityId}
              className="post-video-rec-card"
              data-activity-id={rec.activityId}
              data-testid={`recommended-activity-${rec.activityId}`}
            >
              <div className="post-video-rec-card__top">
                <span className="compassion-subcard__badge">
                  {rec.activityId === "Video-Based_Activity_08_03" ? (
                    <HelpCircle size={13} aria-hidden="true" />
                  ) : (
                    <Sparkles size={13} aria-hidden="true" />
                  )}
                  {rec.typeLabel}
                </span>
                <span
                  className={`status ${rec.completed ? "status--done" : "status--pending"}`}
                >
                  {rec.completed ? (isReflection ? "Saved" : "Completed") : "Not started"}
                </span>
              </div>

              <h5 className="post-video-rec-card__title">{rec.title}</h5>
              <p className="post-video-rec-card__description">
                {rec.description}
              </p>

              <div className="post-video-rec-card__footer">
                <button
                  type="button"
                  className="compassion-btn compassion-btn--primary"
                  data-testid={`start-activity-${rec.activityId}`}
                  onClick={() => onStartActivity?.(rec.activityId)}
                >
                  {actionLabel}
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function Skill8ActivityModal({
  activityId,
  activity,
  completed = false,
  completing = false,
  onComplete,
  onClose,
}) {
  useEffect(() => {
    if (!activityId || !activity) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !completing) {
        onClose?.();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activityId, activity, completing, onClose]);

  if (!activityId || !activity) return null;

  const modalContent = (
    <div
      className="skill8-activity-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !completing) {
          onClose?.();
        }
      }}
    >
      <div
        className="skill8-activity-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Kind and Firm practice activity"
        data-testid={`skill8-activity-modal-${activityId}`}
      >
        <div className="skill8-activity-modal__header">
          <div>
            <p className="compassion-activity-section__eyebrow">
              {activity?.display_category || "Video-Based Activity"}
            </p>
            <h4 className="skill8-activity-modal__title">
              {activityId === "Video-Based_Activity_08_03"
                ? "Multiple Choice Questions"
                : "Drag and Drop"}
            </h4>
          </div>
          <button
            type="button"
            className="skill8-activity-modal__close"
            onClick={() => !completing && onClose?.()}
            disabled={completing}
            aria-label="Close activity"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="skill8-activity-modal__body">
          <Skill8HtmlActivityFrame
            activity={activity}
            activityId={activityId}
            completed={completed}
            completing={completing}
            onComplete={onComplete}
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
