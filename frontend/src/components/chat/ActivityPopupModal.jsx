import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Check, CheckCircle2, Clock, Play, RotateCcw, X } from "lucide-react";
import {
  canSubmitActivityModal,
  detectActivityRendererType,
  getActivityFeedback,
  isActivityDataComplete,
  playableVideoUrlOf,
} from "../../utils/embeddedActivityMeta";
import { resolveActivityModalAction } from "../../utils/activitySafety";
import {
  BodyMapSensationActivity,
  GuidedPracticeStepsActivity,
  InteractiveDialogueActivity,
  MultiBucketDragDropActivity,
  ScenarioChoiceActivity,
  SensationActivity,
  StructuredPromptsActivity,
} from "../content/EmbeddedActivities";
import {
  SKILL8_HTML_ACTIVITY_IDS,
  Skill8HtmlActivityFrame,
} from "../content/CompassionInAction";
import "../content/CompassionInAction.css";
import "../../pages/ContentPage.css";

export default function ActivityPopupModal(props) {
  const { isOpen, activity, isLoading = false, loadError = "" } = props;
  const activityId = activity?.id || activity?.item_id || activity?.activity_id || activity?.video_id || activity?.quiz_id || "";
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
  const [selectedOption, setSelectedOption] = useState(null);
  const [reflectionText, setReflectionText] = useState(
    typeof savedReflection === "string" ? savedReflection : "",
  );
  const [practiceConfirmed, setPracticeConfirmed] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [completedFeedback, setCompletedFeedback] = useState("");
  const [retryingInReview, setRetryingInReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState("");
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);

  const activityId = activity?.id || activity?.item_id || activity?.activity_id || activity?.video_id || activity?.quiz_id || "";
  const rendererType = detectActivityRendererType(activity);
  const hasCompleteData = isActivityDataComplete(activity);
  const isMultiScenario = rendererType === "scenario_choice"
    && Array.isArray(activity?.scenarios)
    && activity.scenarios.length > 0;
  const isEmbeddedRenderer = [
    "body_map_sensation",
    "sensation_drag_drop",
    "multi_bucket_drag_drop",
    "compassion_drag_drop",
    "interactive_dialogue",
    "guided_practice_steps",
    "structured_prompts",
  ].includes(rendererType) || isMultiScenario || SKILL8_HTML_ACTIVITY_IDS.has(activityId);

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
  const instructions = activity?.instructions || activity?.content || activity?.description || activity?.question || "";
  const effectiveCompleted = Boolean(completedFeedback) || (isCompleted && !retryingInReview);
  const canSubmit = canSubmitActivityModal(activity, {
    selectedOption,
    reflectionText,
    practiceConfirmed,
    isSubmitting,
    isCompleted: effectiveCompleted,
  });

  const handleQuizSubmit = async (event) => {
    event?.preventDefault();
    const questions = Array.isArray(activity?.questions) ? activity.questions : [];
    if (!questions.length || isSubmitting) return;
    if (questions.some((_, idx) => quizAnswers[idx] === undefined)) {
      setValidationError("Please answer all questions before submitting.");
      return;
    }
    setValidationError("");
    const submissionAnswers = questions.reduce((acc, question, index) => {
      const key = question?.question_id || String(index);
      if (quizAnswers[index] !== undefined) {
        acc[key] = quizAnswers[index];
      }
      return acc;
    }, {});
    const response = await onSubmit?.(`Completed "${title}"`, {
      activitySubmission: true,
      quizSubmission: true,
      answers: submissionAnswers,
    });
    if (response && typeof response === "object" && response.quizResult) {
      setQuizResult(response.quizResult);
      if (response.quizResult.completed) {
        setCompletedFeedback(
          response.quizResult.skillCompleted
            ? `Skill completed! Quiz passed with ${response.quizResult.score}%!`
            : response.quizResult.objectiveCompleted
              ? `${response.quizResult.completedObjective?.title || "Learning objective"} completed! Score: ${response.quizResult.score}%`
              : `Quiz passed with ${response.quizResult.score}%!`,
        );
      }
    } else if (response === true) {
      setCompletedFeedback(`Quiz submitted for "${title}".`);
    }
  };

  const handleEmbeddedComplete = async (_id, _type, details = {}) => {
    if (isCompleted) {
      setReviewNotice("Practice reviewed! Your previous completion is already saved.");
      setRetryingInReview(false);
      return true;
    }
    if (isSubmitting) return false;
    const rawReflection = typeof details?.reflection === "string" ? details.reflection.trim() : "";
    const rawResponses = details?.responses && typeof details.responses === "object"
      ? Object.values(details.responses).filter((v) => typeof v === "string" && v.trim()).map((v) => v.trim())
      : [];
    const combinedFreeText = [rawReflection, ...rawResponses].filter(Boolean).join("\n").trim();
    const action = resolveActivityModalAction({
      text: combinedFreeText,
      actionType: "submit",
      isCompleted,
    });
    if (action.route === "chat_interrupt" && onInterruptToChat) {
      await onInterruptToChat(combinedFreeText);
      return false;
    }
    const summaryText = rawReflection
      ? `Completed "${title}" with reflection: ${rawReflection}`
      : `I've completed "${title}".`;
    const ok = await onSubmit?.(summaryText, {
      activitySubmission: true,
      activityConfirmation: true,
      activityResponse: summaryText,
      activityReflectionText: rawReflection || undefined,
      activityReflectionResponses: rawResponses.length > 0 ? rawResponses : undefined,
      activityDetails: details,
    });
    if (ok) {
      setCompletedFeedback(`Great work! You've completed "${title}".`);
    }
    return Boolean(ok);
  };

  const handleNativeSubmit = async (event) => {
    event?.preventDefault();
    if (!canSubmit) {
      if (!hasCompleteData) {
        setValidationError("The approved activity content is incomplete and cannot be submitted.");
      } else if (rendererType === "scenario_choice" && !selectedOption) {
        setValidationError("Please choose an option before submitting.");
      } else if (rendererType === "reflection_text" && !reflectionText.trim()) {
        setValidationError("Please write a short reflection before submitting.");
      }
      return;
    }
    setValidationError("");

    let submissionText = `I've completed "${title}".`;
    let options = {
      activitySubmission: true,
      activityConfirmation: true,
    };

    if (rendererType === "scenario_choice") {
      const chosen = activity.options.find((opt) => (opt?.id || opt) === selectedOption);
      const chosenText = chosen?.text || chosen || selectedOption;
      submissionText = `Option ${selectedOption}: "${chosenText}"`;
      options = {
        activitySubmission: true,
        activityConfirmation: true,
        activityResponse: submissionText,
        selectedOption,
      };
    } else if (rendererType === "video") {
      submissionText = `I've watched "${title}".`;
      options = {
        activitySubmission: true,
        activityConfirmation: true,
        activityResponse: submissionText,
      };
    } else if (rendererType === "reflection_text") {
      const trimmed = reflectionText.trim();
      submissionText = trimmed;
      options = {
        activitySubmission: true,
        activityResponse: trimmed,
        activityReflectionText: trimmed,
        activityConfirmation: activityMode === "combined" ? practiceConfirmed : true,
      };
    }

    if (isCompleted) {
      setCompletedFeedback(
        rendererType === "scenario_choice" && activity.feedback
          ? getActivityFeedback(activity, selectedOption)
          : `Practice reviewed! Your previous completion for "${title}" is already saved.`,
      );
      setRetryingInReview(false);
      return;
    }

    const action = resolveActivityModalAction({
      text: rendererType === "reflection_text" ? reflectionText.trim() : submissionText,
      actionType: "submit",
      isCompleted,
    });
    if (action.route === "chat_interrupt" && onInterruptToChat) {
      await onInterruptToChat(rendererType === "reflection_text" ? reflectionText.trim() : submissionText);
      return;
    }

    const ok = await onSubmit?.(submissionText, options);
    if (ok) {
      if (rendererType === "scenario_choice" && activity.feedback) {
        setCompletedFeedback(getActivityFeedback(activity, selectedOption));
      } else {
        onClose?.();
      }
    }
  };

  const renderEmbeddedActivity = () => {
    const commonProps = {
      activity,
      completed: isCompleted && !retryingInReview && !completedFeedback,
      completing: isSubmitting,
      onComplete: handleEmbeddedComplete,
    };

    const htmlActivityId = activity?.item_id || activity?.activity_id || activity?.id || activity?.progress_item_id;
    if (htmlActivityId && SKILL8_HTML_ACTIVITY_IDS.has(htmlActivityId)) {
      return <Skill8HtmlActivityFrame {...commonProps} activityId={htmlActivityId} />;
    }

    switch (rendererType) {
      case "body_map_sensation":
        return <BodyMapSensationActivity {...commonProps} />;
      case "sensation_drag_drop":
        return <SensationActivity {...commonProps} />;
      case "multi_bucket_drag_drop":
        return <MultiBucketDragDropActivity {...commonProps} />;
      case "compassion_drag_drop":
        return <Skill8HtmlActivityFrame {...commonProps} activityId={activityId} />;
      case "scenario_choice":
        return <ScenarioChoiceActivity {...commonProps} />;
      case "interactive_dialogue":
        return <InteractiveDialogueActivity {...commonProps} />;
      case "guided_practice_steps":
        return <GuidedPracticeStepsActivity {...commonProps} />;
      case "structured_prompts":
        return <StructuredPromptsActivity {...commonProps} />;
      default:
        return null;
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose?.();
        }
      }}
    >
      <div className="activity-popup-modal w-full max-w-2xl rounded-2xl border border-gray-200 bg-white shadow-xl overflow-hidden font-sans">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 bg-emerald-50/70 px-5 py-4">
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
                : 80;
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
                      quizResult.skillCompleted || quizResult.isSkillQuiz ? (
                        <div className="mt-1 text-emerald-700">
                          <p>
                            {quizResult.skillCompleted
                              ? "Skill quiz passed and saved! This skill is now completed."
                              : "Skill quiz passed and saved! Your skill progress has been updated."}
                          </p>
                        </div>
                      ) : quizResult.objectiveCompleted ? (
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
