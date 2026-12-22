import { useEffect, useState } from "react";
import { AlertCircle, Check, CheckCircle2, RotateCcw } from "lucide-react";
import { ambientSoundManager } from "../../theme/ambientSoundManager";
import {
  canSubmitActivityModal,
  detectActivityRendererType,
  getActivityFeedback,
  getVideoContentFormat,
  isActivityDataComplete,
  normalizeEmbeddedActivity,
  playableVideoUrlOf,
} from "../../utils/embeddedActivityMeta";
import { resolveActivityModalAction } from "../../utils/activitySafety";
import { getActivityId, resolveHtmlActivityUrl, SKILL8_HTML_ACTIVITY_IDS } from "../../utils/activityPreview";
import { buildLearningContentBlocks, resolvePdfImageUrl } from "../../utils/learningContentImages";
import {
  BodyMapSensationActivity,
  GuidedPracticeStepsActivity,
  InteractiveDialogueActivity,
  InterdependenceMealActivity,
  MatchingPairsActivity,
  MultiBucketDragDropActivity,
  NaikanPracticeActivity,
  ScenarioChoiceActivity,
  SensationActivity,
  SequenceOrderingActivity,
  StrategySelectionActivity,
  StructuredPromptsActivity,
} from "./EmbeddedActivities";
import { Skill8HtmlActivityFrame } from "./CompassionInAction";
import "./CompassionInAction.css";
import "../../pages/ContentPage.css";

export default function ActivityRunner({
  activity,
  isLoading = false,
  loadError = "",
  isCompleted = false,
  isSubmitting = false,
  submitError = "",
  continueLabel = "Continue",
  closeLabel = "Close",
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
  const [videoAnswers, setVideoAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [failedImages, setFailedImages] = useState({});

  const activityId = getActivityId(activity);
  const rendererType = detectActivityRendererType(activity);
  const playableVideoUrl = rendererType === "video" ? playableVideoUrlOf(activity) : "";
  const videoSourceId = playableVideoUrl ? `activity-video:${activityId || playableVideoUrl}` : null;

  useEffect(() => {
    if (!videoSourceId) return undefined;
    return () => {
      ambientSoundManager.resumeAfterVideo(videoSourceId);
    };
  }, [videoSourceId]);
  const hasCompleteData = isActivityDataComplete(activity);
  const isMultiScenario = rendererType === "scenario_choice"
    && Array.isArray(activity?.scenarios)
    && activity.scenarios.length > 0;
  const isEmbeddedRenderer = [
    "body_map_sensation",
    "sensation_drag_drop",
    "multi_bucket_drag_drop",
    "matching_pairs",
    "compassion_drag_drop",
    "interactive_dialogue",
    "guided_practice_steps",
    "sequence_ordering",
    "structured_prompts",
    "strategy_selection",
    "interdependence_meal",
    "naikan_practice",
    "interactive_html",
  ].includes(rendererType) || isMultiScenario || SKILL8_HTML_ACTIVITY_IDS.has(activityId);

  const title = activity?.title && activity.title !== "No activity selected"
    ? activity.title
    : isLoading
      ? "Loading activity..."
      : "Activity";
  const activityMode = activity?.interaction_type
    || (activity?.type === "reflection" ? "reflective" : "practical");
  const isPersonalPractice = String(activity?.display_category || "").trim().toLowerCase() === "personal practice"
    || activity?.type === "practice"
    || activity?.category === "grounding_practice"
    || ["guided_practice_steps", "naikan_practice"].includes(rendererType);
  const rawInstructions = activity?.instructions || activity?.content || activity?.description || "";
  const normalizedQuestion = String(activity?.question || "").trim();
  const instructions = !activity?.scenario && normalizedQuestion && rawInstructions.trim() === normalizedQuestion
    ? ""
    : rawInstructions || (activity?.scenario ? activity?.question || "" : "");
  const normalizedInstructions = String(instructions || "").trim();
  const extraReflectionQuestions = Array.isArray(activity?.questions)
    ? activity.questions.filter((q, idx, arr) => {
        const text = String(q || "").trim();
        if (!text) return false;
        if (text === normalizedQuestion || text === normalizedInstructions) return false;
        return arr.findIndex((item) => String(item || "").trim() === text) === idx;
      })
    : [];
  const effectiveCompleted = Boolean(completedFeedback) || (isCompleted && !retryingInReview);
  const rawVideoCheckQuestions = activity?.completion_check?.questions || activity?.questions;
  const videoCheckQuestions = activity?.completion_policy === "video_check"
    && Array.isArray(rawVideoCheckQuestions)
    ? rawVideoCheckQuestions.filter((question) => (
        question
        && typeof question === "object"
        && Array.isArray(question.options)
        && ["answer", "correct_answer", "correctAnswer", "correct_option", "best_answer", "bestAnswer"]
          .some((key) => question[key] !== undefined && question[key] !== null)
      ))
    : [];
  const canSubmit = rendererType === "video"
    ? videoCheckQuestions.length > 0
      && videoCheckQuestions.every((_, index) => videoAnswers[index] !== undefined)
      && !isSubmitting
      && !effectiveCompleted
    : canSubmitActivityModal(activity, {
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
    if (isCompleted && !isPersonalPractice) {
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
      isCompleted: isCompleted && !isPersonalPractice,
    });
    if (action.route === "chat_interrupt" && onInterruptToChat) {
      await onInterruptToChat(combinedFreeText);
      return false;
    }
    const isPracticeReattempt = Boolean(isPersonalPractice && (isCompleted || retryingInReview));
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
      ...(isPracticeReattempt ? { isPracticeReattempt: true } : {}),
    });
    if (ok) {
      if (isPracticeReattempt) {
        setReviewNotice(
          `Your Personal Practice response for "${title}" has been saved. Existing course progress was preserved.`,
        );
        setRetryingInReview(false);
      } else {
        setCompletedFeedback(`Great work! You've completed "${title}".`);
      }
    }
    return Boolean(ok);
  };

  const handleVideoEnded = async () => {
    ambientSoundManager.resumeAfterVideo(videoSourceId);
    if (effectiveCompleted || isSubmitting || videoCheckQuestions.length > 0) {
      return;
    }
    setValidationError("");
    const submissionText = `Finished watching "${title}".`;
    const ok = await onSubmit?.(submissionText, {
      activitySubmission: true,
      activityConfirmation: true,
      activityResponse: submissionText,
      completionEvidencePayload: { watched: true },
    });
    if (ok) {
      setCompletedFeedback(`Great work! You've finished watching "${title}".`);
    }
  };

  const handleNativeSubmit = async (event) => {
    event?.preventDefault();
    if (!canSubmit) {
      if (!hasCompleteData) {
        setValidationError("The approved activity content is incomplete and cannot be submitted.");
      } else if (rendererType === "video") {
        setValidationError("Playback alone does not complete a video. Answer its server-authored knowledge check.");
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
        completionEvidencePayload: { selectedOption },
      };
    } else if (rendererType === "video") {
      submissionText = `Answered the knowledge check for "${title}".`;
      const answers = videoCheckQuestions.reduce((result, question, index) => {
        result[question.question_id || question.id || String(index)] = videoAnswers[index];
        return result;
      }, {});
      options = {
        activitySubmission: true,
        activityConfirmation: true,
        activityResponse: submissionText,
        completionEvidencePayload: { answers },
      };
    } else if (rendererType === "reflection_text") {
      const trimmed = reflectionText.trim();
      const hasPreviousReflection = typeof savedReflection === "string" && savedReflection.trim().length > 0;
      submissionText = trimmed;
      options = {
        activitySubmission: true,
        activityResponse: trimmed,
        activityReflectionText: trimmed,
        activityConfirmation: activityMode === "combined" ? practiceConfirmed : true,
        ...(isCompleted || hasPreviousReflection ? { isReflectionReattempt: true } : {}),
        ...(isPersonalPractice && (isCompleted || hasPreviousReflection) ? { isPracticeReattempt: true } : {}),
      };
    } else if (rendererType === "learning_content") {
      submissionText = `Completed reading "${title}".`;
      options = {
        activitySubmission: true,
        activityConfirmation: true,
        completionEvidencePayload: { acknowledged: true },
      };
    } else if (isPersonalPractice && isCompleted) {
      options.isPracticeReattempt = true;
    }

    if (isCompleted && rendererType !== "reflection_text" && !isPersonalPractice) {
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
      isCompleted: isCompleted && rendererType !== "reflection_text" && !isPersonalPractice,
    });
    if (action.route === "chat_interrupt" && onInterruptToChat) {
      await onInterruptToChat(rendererType === "reflection_text" ? reflectionText.trim() : submissionText);
      return;
    }

    const ok = await onSubmit?.(submissionText, options);
    if (ok) {
      if (rendererType === "reflection_text" && options?.isReflectionReattempt) {
        setCompletedFeedback(
          "Your new reflection response has been saved. Existing course progress was preserved.",
        );
        setRetryingInReview(false);
      } else if (options?.isPracticeReattempt) {
        setCompletedFeedback(
          `Your Personal Practice response for "${title}" has been saved. Existing course progress was preserved.`,
        );
        setRetryingInReview(false);
      } else if (rendererType === "scenario_choice" && activity.feedback) {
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
    const htmlActivityUrl = htmlActivityId ? resolveHtmlActivityUrl(activity, htmlActivityId) : "";
    if (
      htmlActivityId
      && (SKILL8_HTML_ACTIVITY_IDS.has(htmlActivityId) || htmlActivityUrl)
      && rendererType !== "video"
      && rendererType !== "quiz"
      && rendererType !== "reflection_text"
    ) {
      return <Skill8HtmlActivityFrame {...commonProps} activityId={htmlActivityId} />;
    }

    switch (rendererType) {
      case "body_map_sensation":
        return <BodyMapSensationActivity {...commonProps} />;
      case "sensation_drag_drop":
        return <SensationActivity {...commonProps} />;
      case "multi_bucket_drag_drop":
        return <MultiBucketDragDropActivity {...commonProps} />;
      case "matching_pairs":
        return <MatchingPairsActivity {...commonProps} />;
      case "compassion_drag_drop": {
        const normalized = normalizeEmbeddedActivity(activity);
        if (
          Array.isArray(normalized?.buckets)
          && Array.isArray(normalized?.items)
        ) {
          return <MultiBucketDragDropActivity {...commonProps} activity={normalized} />;
        }
        return <Skill8HtmlActivityFrame {...commonProps} activityId={activityId} />;
      }
      case "interactive_html":
        return <Skill8HtmlActivityFrame {...commonProps} activityId={activityId} />;
      case "scenario_choice":
        return <ScenarioChoiceActivity {...commonProps} />;
      case "interactive_dialogue":
        return <InteractiveDialogueActivity {...commonProps} />;
      case "guided_practice_steps":
        return <GuidedPracticeStepsActivity {...commonProps} />;
      case "sequence_ordering":
        return <SequenceOrderingActivity {...commonProps} />;
      case "structured_prompts":
        return <StructuredPromptsActivity {...commonProps} />;
      case "strategy_selection":
        return <StrategySelectionActivity {...commonProps} />;
      case "interdependence_meal":
        return <InterdependenceMealActivity {...commonProps} />;
      case "naikan_practice":
        return <NaikanPracticeActivity {...commonProps} />;
      default:
        return null;
    }
  };

  return (
    <>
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
              {onClose && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onClose?.()}
                    className="activity-popup-modal__btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors"
                  >
                    <Check size={14} />
                    {continueLabel}
                  </button>
                </div>
              )}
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
                className="activity-popup-modal__btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors"
              >
                <RotateCcw size={13} />
                Try Again
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={() => onClose?.()}
                  className="activity-popup-modal__btn-primary rounded-lg px-4 py-2 text-xs font-semibold transition-colors"
                >
                  {closeLabel}
                </button>
              )}
            </div>
          )}
          {!completedFeedback && isCompleted && retryingInReview && onClose && (
            <div className="flex justify-end border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={() => onClose?.()}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
              >
                {closeLabel}
              </button>
            </div>
          )}
          {!isCompleted && !completedFeedback && onClose && (
            <div className="flex justify-end border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={() => onClose?.()}
                disabled={isSubmitting}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                {closeLabel}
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
                  {onClose && (
                    <button
                      type="button"
                      onClick={() => onClose?.()}
                      disabled={isSubmitting}
                      className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                    >
                      {closeLabel}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isSubmitting || questions.some((_, idx) => quizAnswers[idx] === undefined)}
                    className="activity-popup-modal__btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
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
                    className="activity-popup-modal__btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors"
                  >
                    <RotateCcw size={13} />
                    {quizResult && !quizResult.completed ? "Retry Quiz" : "Retake Quiz"}
                  </button>
                )}
                {onClose && (
                  <button
                    type="button"
                    onClick={() => onClose?.()}
                    className="activity-popup-modal__btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors"
                  >
                    <Check size={14} />
                    {isCompleted ? closeLabel : continueLabel}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {!isLoading && !loadError && hasCompleteData && !isEmbeddedRenderer && rendererType !== "quiz" && (
        <form onSubmit={handleNativeSubmit} className="space-y-4">
          {activity.scenario && (
            <div className="activity-popup-modal__tint-box rounded-xl p-3.5">
              <p className="activity-popup-modal__tint-heading text-[11px] font-semibold uppercase tracking-wide">
                Situation
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-800">
                {activity.scenario}
              </p>
            </div>
          )}

          {activity.question && !activity.scenario && (
            <div className="activity-popup-modal__tint-box rounded-xl p-3.5">
              <p className="text-sm font-medium leading-relaxed text-gray-900">
                {activity.question}
              </p>
            </div>
          )}

          {instructions && rendererType !== "learning_content" && rendererType !== "video" && (
            <p className="whitespace-pre-line text-sm leading-6 text-gray-700">
              {instructions}
            </p>
          )}

          {rendererType === "learning_content" && (
            <div className="learning-content-modal space-y-4">
              {activity.category && (
                <span className="activity-popup-modal__btn-secondary inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium">
                  {activity.category}
                </span>
              )}
              {Array.isArray(activity.sections) && activity.sections.length > 0 ? (
                <div className="space-y-3">
                  {activity.sections.map((sec, sIdx) => (
                    <section
                      key={sIdx}
                      className="learning-content-modal__section rounded-xl border border-gray-100 bg-gray-50/70 p-4 space-y-1.5"
                    >
                      {sec.heading && (
                        <h3 className="text-sm font-semibold text-gray-900">
                          {sec.heading}
                        </h3>
                      )}
                      {sec.content && (
                        <p className="whitespace-pre-line text-sm leading-6 text-gray-700">
                          {sec.content}
                        </p>
                      )}
                    </section>
                  ))}
                </div>
              ) : (
                <>
                  {buildLearningContentBlocks(activity).map((block) => (
                    block.type === "paragraph" ? (
                      <p key={block.key} className="whitespace-pre-line text-sm leading-6 text-gray-700">
                        {block.text}
                      </p>
                    ) : (
                      <div
                        key={block.key}
                        className={`learning-content-figures ${
                          block.images.length > 1 ? "learning-content-figures--multi" : ""
                        }`}
                      >
                        {block.images.map((img, imgIdx) => {
                          const imgKey = `${block.key}-${img.imageId || imgIdx}`;
                          const src = resolvePdfImageUrl(img.imageUrl);
                          const hasFailed = !src || Boolean(failedImages[imgKey]);
                          return (
                            <figure key={imgKey} className="learning-content-figure">
                              {hasFailed ? (
                                <div className="learning-content-figure__fallback" role="img" aria-label={img.alt || img.caption || "Diagram unavailable"}>
                                  <span>{img.alt || img.caption || "Illustration currently unavailable."}</span>
                                </div>
                              ) : (
                                <img
                                  src={src}
                                  alt={img.alt || img.caption || title}
                                  loading="lazy"
                                  className="learning-content-figure__img"
                                  onError={() => {
                                    setFailedImages((prev) => ({ ...prev, [imgKey]: true }));
                                  }}
                                />
                              )}
                              {img.caption && (
                                <figcaption className="learning-content-figure__caption">
                                  {img.caption}
                                </figcaption>
                              )}
                            </figure>
                          );
                        })}
                      </div>
                    )
                  ))}
                  {Array.isArray(activity.stages) && activity.stages.length > 0 && (
                    <ol className="list-decimal pl-5 space-y-2 text-sm leading-6 text-gray-700">
                      {activity.stages.map((stage, stIdx) => (
                        <li key={stIdx}>
                          <strong className="text-gray-900">{stage.name}:</strong> {stage.description}
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              )}
            </div>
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
                        ? "activity-popup-modal__option-selected font-medium"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                    } disabled:opacity-70`}
                  >
                    <span
                      className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        isSelected ? "activity-popup-modal__option-badge-selected" : "bg-gray-100 text-gray-600"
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

          {rendererType === "video" && (() => {
            const videoUrl = playableVideoUrlOf(activity);
            const videoFormat = getVideoContentFormat(activity);
            return (
            <div className="space-y-3">
              {(videoFormat === "html" ? videoUrl : playableVideoUrl) ? (
                videoFormat === "html" ? (
                  <div className="w-full overflow-hidden rounded-xl border border-gray-200 bg-black">
                    <iframe
                      src={videoUrl}
                      title={title}
                      className="block w-full h-[clamp(360px,62vh,680px)] border-0"
                      allowFullScreen
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <video
                    className="w-full max-h-[62vh] rounded-xl border border-gray-200 bg-black object-contain"
                    controls
                    preload="metadata"
                    aria-label={title}
                    onPlay={() => ambientSoundManager.suspendForVideo(videoSourceId)}
                    onEnded={handleVideoEnded}
                  >
                    <source src={playableVideoUrl} type="video/mp4" />
                    Your browser does not support the video tag.
                  </video>
                )
              ) : (
                <div className="activity-popup-modal__tint-box rounded-xl p-4 text-sm text-gray-800 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="activity-popup-modal__tint-heading">{title}</strong>
                    {activity?.duration && (
                      <span className="activity-popup-modal__tint-heading text-xs font-medium">{activity.duration}</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-600">
                    Video preview summary (video file will appear here once uploaded):
                  </p>
                  {activity?.description && (
                    <p className="text-sm leading-relaxed text-gray-700">{activity.description}</p>
                  )}
                </div>
              )}
              {videoCheckQuestions.length > 0 && (
                <div className="space-y-4" aria-label="Video knowledge check">
                  {videoCheckQuestions.map((question, questionIndex) => (
                    <fieldset key={question.question_id || question.id || questionIndex} className="activity-popup-modal__tint-box rounded-xl p-3">
                      <legend className="px-1 text-sm font-medium text-gray-800">{question.question}</legend>
                      <div className="mt-2 space-y-2">
                        {question.options.map((option, optionIndex) => {
                          const optionValue = option?.id || option?.key || option?.label || option;
                          const optionText = option?.text || option?.value || optionValue;
                          return (
                            <label key={optionValue || optionIndex} className="flex items-center gap-2 text-sm text-gray-700">
                              <input
                                type="radio"
                                name={`video-check-${activityId}-${questionIndex}`}
                                value={optionValue}
                                checked={videoAnswers[questionIndex] === optionValue}
                                disabled={isSubmitting || effectiveCompleted}
                                onChange={() => {
                                  setVideoAnswers((current) => ({ ...current, [questionIndex]: optionValue }));
                                  setValidationError("");
                                }}
                              />
                              <span>{optionText}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}
                </div>
              )}
            </div>
            );
          })()}

          {rendererType === "reflection_text" && (
            <div className="space-y-3">
              {extraReflectionQuestions.length > 0 && (
                <ul className="list-disc pl-5 space-y-1 text-xs leading-5 text-gray-600">
                  {extraReflectionQuestions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              )}
              {typeof savedReflection === "string" && savedReflection.trim() && (
                <div
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-700"
                  data-testid="previous-reflection-response"
                >
                  <p className="font-semibold text-slate-800">Previous Response</p>
                  <p className="mt-1 whitespace-pre-wrap">{savedReflection.trim()}</p>
                </div>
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
                className="activity-popup-modal__textarea w-full rounded-xl border border-gray-200 p-3 text-sm leading-6 text-gray-800 focus:outline-none"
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
                {isCompleted && rendererType !== "learning_content" && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompletedFeedback("");
                      setSelectedOption(null);
                      setReflectionText("");
                      setPracticeConfirmed(false);
                      setRetryingInReview(true);
                    }}
                    className="activity-popup-modal__btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors"
                  >
                    <RotateCcw size={13} />
                    Try Again
                  </button>
                )}
                {onClose && (
                  <button
                    type="button"
                    onClick={() => onClose?.()}
                    className="activity-popup-modal__btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors"
                  >
                    <Check size={14} />
                    {isCompleted ? closeLabel : continueLabel}
                  </button>
                )}
              </>
            ) : (
              <>
                {onInterruptToChat && (
                  <button
                    type="button"
                    onClick={() => onInterruptToChat(reflectionText.trim())}
                    disabled={isSubmitting}
                    className="activity-popup-modal__btn-secondary rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    Talk in Chat
                  </button>
                )}
                {onClose && (
                  <button
                    type="button"
                    onClick={() => onClose?.()}
                    disabled={isSubmitting}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    {closeLabel}
                  </button>
                )}
                {!(rendererType === "video" && videoCheckQuestions.length === 0) && (
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="activity-popup-modal__btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
                  >
                    <Check size={14} />
                    {isSubmitting
                      ? "Saving..."
                      : rendererType === "learning_content"
                        ? "Mark as Read"
                        : rendererType === "reflection_text"
                          ? "Submit"
                          : "Submit Activity"}
                  </button>
                )}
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

      {(isLoading || loadError || !hasCompleteData) && onClose && (
        <div className="flex justify-end border-t border-gray-100 pt-3">
          <button
            type="button"
            onClick={() => onClose?.()}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            {closeLabel}
          </button>
        </div>
      )}
    </>
  );
}
