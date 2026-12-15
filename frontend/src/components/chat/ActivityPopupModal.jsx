import { useEffect } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Clock, ExternalLink, Play, X } from "lucide-react";
import { detectActivityRendererType } from "../../utils/embeddedActivityMeta";
import {
  buildActivityPreviewUrl,
  getActivityId,
  saveActivityPreviewSnapshot,
} from "../../utils/activityPreview";
import ActivityRunner from "../content/ActivityRunner";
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
  continueLabel = "Continue to Quick Check",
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

  const title = activity?.title && activity.title !== "No activity selected"
    ? activity.title
    : isLoading
      ? "Loading activity..."
      : "Activity";
  const activityMode = activity?.interaction_type
    || (activity?.type === "reflection" ? "reflective" : "practical");
  const badge = rendererType === "video"
    ? "Video"
    : rendererType === "quiz"
      ? "Quiz"
      : activityMode === "reflective"
        ? "Reflection"
        : "Try this";

  const previewUrl = !isLoading && !loadError && activityId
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
        <div className="activity-popup-modal__header shrink-0 flex items-start justify-between gap-3 border-b border-gray-100 bg-emerald-50/70 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-xs">
              <Play size={16} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  {badge}
                </span>
                {activity?.duration && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                    <Clock size={11} />
                    {activity.duration}
                  </span>
                )}
                {isCompleted && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    <CheckCircle2 size={11} />
                    Completed
                  </span>
                )}
              </div>
              <h2
                id="activity-modal-title"
                className="mt-0.5 text-base font-semibold text-gray-900"
              >
                {title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !isSubmitting && onClose?.()}
            disabled={isSubmitting}
            aria-label="Close activity"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-white/80 hover:text-gray-700 transition-colors disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-y-auto px-5 py-4 space-y-4">
          {isLoading && (
            <div className="flex items-center justify-center py-10 text-sm text-gray-600" role="status">
              Loading activity...
            </div>
          )}

          {!isLoading && loadError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-5 text-red-800"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-600" />
              <span>{loadError}</span>
            </div>
          )}

          {!isLoading && !loadError && !hasCompleteData && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-5 text-amber-900"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-700" />
              <span>
                The approved activity content for this item is incomplete or unavailable right now.
                Please close this window and try again later.
              </span>
            </div>
          )}

          {!isLoading && !loadError && hasCompleteData && isEmbeddedRenderer && (
            <div className="space-y-3">
              {renderEmbeddedActivity()}
              {completedFeedback && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm leading-relaxed text-emerald-900">
                    <p className="flex items-center gap-1.5 font-semibold text-emerald-800">
                      <CheckCircle2 size={16} />
                      Completed
                    </p>
                    <p className="mt-1">{completedFeedback}</p>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onClose?.()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                    >
                      <Check size={14} />
                      {continueLabel}
                    </button>
                  </div>
                </div>
              )}
              {!completedFeedback && isCompleted && !retryingInReview && (
                <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setReviewNotice("");
                      setRetryingInReview(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                  >
                    <RotateCcw size={13} />
                    Try Again
                  </button>
                  <button
                    type="button"
                    onClick={() => onClose?.()}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                  >
                    Close
                  </button>
                </div>
              )}
              {!completedFeedback && isCompleted && retryingInReview && (
                <div className="flex justify-end border-t border-gray-100 pt-3">
                  <button
                    type="button"
                    onClick={() => onClose?.()}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Close
                  </button>
                </div>
              )}
              {!isCompleted && !completedFeedback && (
                <div className="flex justify-end border-t border-gray-100 pt-3">
                  <button
                    type="button"
                    onClick={() => onClose?.()}
                    disabled={isSubmitting}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          )}

          {!isLoading && !loadError && hasCompleteData && rendererType === "quiz" && (() => {
            const questions = Array.isArray(activity?.questions) ? activity.questions : [];
            const passingScore = Number.isFinite(quizResult?.passingScore)
              ? quizResult.passingScore
              : Number.isFinite(activity?.passing_score)
                ? activity.passing_score
                : 90;
            const missingActivity = quizResult?.missingCompletionItems?.find(
              (item) => ["activity", "practice"].includes(item?.type),
            );
            const showQuizForm = (!isCompleted || retryingInReview) && !quizResult;
            return (
              <div className="space-y-4">
                {instructions && (
                  <p className="whitespace-pre-line text-sm leading-6 text-gray-700">
                    {instructions}
                  </p>
                )}

                {isCompleted && !retryingInReview && !quizResult && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
                    <p className="flex items-center gap-1.5 font-semibold text-emerald-800">
                      <CheckCircle2 size={16} />
                      Quiz Completed{typeof quizScore === "number" ? ` (${quizScore}%)` : ""}
                    </p>
                    <p className="mt-1">Your passing score is already saved.</p>
                  </div>
                )}

                {quizResult && (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 text-sm" role="status">
                    <strong className="text-gray-900">
                      Score: {quizResult.score}% ({quizResult.correct}/{quizResult.total})
                    </strong>
                    {quizResult.completed ? (
                      quizResult.objectiveCompleted ? (
                        <div className="mt-1 text-emerald-700">
                          <p>{quizResult.completedObjective?.title || "Learning objective"} completed. Both its activity and quiz are saved.</p>
                          {quizResult.nextObjective?.title ? (
                            <p className="mt-1">Next objective: {quizResult.nextObjective.title}.</p>
                          ) : null}
                        </div>
                      ) : (
                        <p className="mt-1 text-amber-700">
                          Quiz passed and saved.{" "}
                          {missingActivity?.title
                            ? `Complete the activity "${missingActivity.title}" to finish this objective.`
                            : "Complete the objective's approved activity to finish this objective."}
                        </p>
                      )
                    ) : (
                      <p className="mt-1 text-amber-700">
                        Your attempt was saved. You need at least {passingScore}% to pass this quiz.
                      </p>
                    )}
                  </div>
                )}

                {showQuizForm && (
                  <form onSubmit={handleQuizSubmit} className="space-y-4">
                    {questions.map((question, qIndex) => (
                      <fieldset
                        key={question?.question_id || qIndex}
                        className="rounded-xl border border-gray-200 p-3.5"
                      >
                        <legend className="px-1 text-sm font-semibold text-gray-900">
                          {qIndex + 1}. {question?.question}
                        </legend>
                        <div className="mt-2.5 space-y-2">
                          {(Array.isArray(question?.options) ? question.options : []).map((option) => (
                            <label
                              key={option}
                              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-gray-100 px-3 py-2 text-sm text-gray-800 hover:bg-gray-50"
                            >
                              <input
                                type="radio"
                                name={`modal-quiz-q-${qIndex}`}
                                value={option}
                                checked={quizAnswers[qIndex] === option}
                                disabled={isSubmitting}
                                onChange={() => {
                                  setQuizAnswers((prev) => ({ ...prev, [qIndex]: option }));
                                  setValidationError("");
                                }}
                              />
                              <span>{option}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    ))}

                    {(validationError || submitError) && (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                      >
                        {validationError || submitError}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 pt-3">
                      <button
                        type="button"
                        onClick={() => onClose?.()}
                        disabled={isSubmitting}
                        className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                      >
                        Close
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting || questions.some((_, idx) => quizAnswers[idx] === undefined)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
                      >
                        <Check size={14} />
                        {isSubmitting ? "Saving..." : "Submit Quiz"}
                      </button>
                    </div>
                  </form>
                )}

                {!showQuizForm && (
                  <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 pt-3">
                    {(isCompleted || (quizResult && !quizResult.completed)) && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuizAnswers({});
                          setQuizResult(null);
                          setCompletedFeedback("");
                          setValidationError("");
                          setRetryingInReview(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                      >
                        <RotateCcw size={13} />
                        {quizResult && !quizResult.completed ? "Retry Quiz" : "Retake Quiz"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onClose?.()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                    >
                      <Check size={14} />
                      {isCompleted ? "Close" : continueLabel}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {!isLoading && !loadError && hasCompleteData && !isEmbeddedRenderer && rendererType !== "quiz" && (
            <form onSubmit={handleNativeSubmit} className="space-y-4">
              {activity.scenario && (
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                    Situation
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-gray-800">
                    {activity.scenario}
                  </p>
                </div>
              )}

              {activity.question && !activity.scenario && (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
                  <p className="text-sm font-medium leading-relaxed text-gray-900">
                    {activity.question}
                  </p>
                </div>
              )}

              {instructions && (
                <p className="whitespace-pre-line text-sm leading-6 text-gray-700">
                  {instructions}
                </p>
              )}

              {rendererType === "scenario_choice" && (
                <div className="flex flex-col gap-2" role="group" aria-label="Activity options">
                  {activity.options.map((opt) => {
                    const optId = opt?.id || opt;
                    const optText = opt?.text || opt;
                    const isSelected = selectedOption === optId;
                    return (
                      <button
                        key={optId}
                        type="button"
                        disabled={isSubmitting || effectiveCompleted}
                        onClick={() => {
                          setSelectedOption(optId);
                          setValidationError("");
                        }}
                        className={`flex items-start gap-2.5 rounded-xl border p-3 text-left text-sm transition-all ${
                          isSelected
                            ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-950 ring-1 ring-emerald-500"
                            : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                        } disabled:opacity-70`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            isSelected ? "bg-emerald-600 text-white" : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {optId}
                        </span>
                        <span className="leading-5">{optText}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {rendererType === "video" && (
                <div className="space-y-3">
                  <video
                    className="w-full rounded-xl border border-gray-200 bg-black"
                    controls
                    preload="metadata"
                    onEnded={() => {
                      setPracticeConfirmed(true);
                      setValidationError("");
                    }}
                    aria-label={title}
                  >
                    <source src={playableVideoUrlOf(activity)} type="video/mp4" />
                    Your browser does not support the video tag.
                  </video>
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={practiceConfirmed}
                      onChange={(event) => {
                        setPracticeConfirmed(event.target.checked);
                        setValidationError("");
                      }}
                      disabled={isSubmitting || effectiveCompleted}
                    />
                    I&apos;ve watched this video
                  </label>
                </div>
              )}

              {rendererType === "reflection_text" && (
                <div className="space-y-3">
                  {Array.isArray(activity.questions) && activity.questions.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1 text-xs leading-5 text-gray-600">
                      {activity.questions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  )}
                  <label className="sr-only" htmlFor={`modal-activity-response-${activityId}`}>
                    Your reflection
                  </label>
                  <textarea
                    id={`modal-activity-response-${activityId}`}
                    value={reflectionText}
                    onChange={(event) => {
                      setReflectionText(event.target.value);
                      setValidationError("");
                    }}
                    disabled={isSubmitting || effectiveCompleted}
                    rows={4}
                    maxLength={1000}
                    placeholder="Write a short reflection..."
                    className="w-full rounded-xl border border-gray-200 p-3 text-sm leading-6 text-gray-800 focus:border-indigo-400 focus:outline-none"
                  />
                  {activityMode === "combined" && (
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={practiceConfirmed}
                        onChange={(event) => {
                          setPracticeConfirmed(event.target.checked);
                          setValidationError("");
                        }}
                        disabled={isSubmitting || effectiveCompleted}
                      />
                      I&apos;ve completed the practice
                    </label>
                  )}
                </div>
              )}

              {(completedFeedback || reviewNotice) && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm leading-relaxed text-emerald-900">
                  <p className="flex items-center gap-1.5 font-semibold text-emerald-800">
                    <CheckCircle2 size={16} />
                    Feedback
                  </p>
                  <p className="mt-1">{completedFeedback || reviewNotice}</p>
                </div>
              )}

              {(validationError || submitError) && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {validationError || submitError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 pt-3">
                {effectiveCompleted ? (
                  <>
                    {isCompleted && (
                      <button
                        type="button"
                        onClick={() => {
                          setCompletedFeedback("");
                          setSelectedOption(null);
                          setReflectionText("");
                          setPracticeConfirmed(false);
                          setRetryingInReview(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                      >
                        <RotateCcw size={13} />
                        Try Again
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onClose?.()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                    >
                      <Check size={14} />
                      {isCompleted ? "Close" : continueLabel}
                    </button>
                  </>
                ) : (
                  <>
                    {onInterruptToChat && (
                      <button
                        type="button"
                        onClick={() => onInterruptToChat(reflectionText.trim())}
                        disabled={isSubmitting}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors disabled:opacity-50"
                      >
                        Talk in Chat
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onClose?.()}
                      disabled={isSubmitting}
                      className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={!canSubmit}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
                    >
                      <Check size={14} />
                      {isSubmitting ? "Saving..." : "Submit Activity"}
                    </button>
                  </>
                )}
              </div>
            </form>
          )}

          {reviewNotice && isEmbeddedRenderer && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              {reviewNotice}
            </div>
          )}

          {submitError && isEmbeddedRenderer && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {submitError}
            </div>
          )}

          {(isLoading || loadError || !hasCompleteData) && (
            <div className="flex justify-end border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={() => onClose?.()}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
}
