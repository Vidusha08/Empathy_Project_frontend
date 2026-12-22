//src/components/chat/chatMessage.jsx
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Lightbulb,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import { normalizeMarkdownText } from "../../utils/markdownFormat";
import {
  buildLearningContentBlocks,
  resolvePdfImageUrl,
} from "../../utils/learningContentImages";
import {
  getActivityButtonState,
  getPersonalPracticeSubtype,
  isPersonalPractice,
} from "../../utils/embeddedActivityMeta";
import {
  getAssessmentPresentation,
  getAssessmentStatusLabel,
} from "../../utils/quickCheck";
import { normalizeSuggestedQuestions } from "../../utils/suggestedQuestions";

function ActionButton({
  children,
  onClick,
  secondary = false,
  disabled = false,
  isChosen = false,
  hasChosen = false,
  isAnswer = false,
  variant,
  ariaLabel,
  buttonType = "button",
  className = "",
}) {
  let styleClasses;

  if (isChosen) {
    styleClasses = "bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-400 ring-offset-1";
  } else if (hasChosen) {
    styleClasses = "cursor-not-allowed bg-gray-100 text-gray-400 border border-gray-200";
  } else if (variant === "yes") {
    styleClasses = "chat-action-btn--yes bg-indigo-600 text-white hover:bg-indigo-700 border border-indigo-600 shadow-sm";
  } else if (variant === "no" || secondary) {
    styleClasses = "chat-action-btn--no bg-white text-gray-700 hover:bg-gray-50 border border-gray-300 shadow-sm";
  } else if (isAnswer) {
    styleClasses = "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50";
  } else {
    styleClasses = "bg-indigo-600 text-white hover:bg-indigo-700";
  }

  return (
    <button
      type={buttonType}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`chat-action-btn inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold min-w-[76px] transition-all ${styleClasses} ${className}`}
    >
      {children}
    </button>
  );
}

function StepContent({ step, skill }) {
  const skillTitle = skill?.title?.replace(/^Skill\s*\d+\s*:\s*/i, "").trim();

  if (step?.type === "objective" || step?.type === "explanation" || step?.type === "learning_objective") {
    return (
      <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white">
            <Sparkles size={17} className="text-indigo-600" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-indigo-600">Let&apos;s explore</p>
            <h3 className="mt-1 text-sm font-semibold text-gray-900">{skillTitle || "A helpful skill"}</h3>
          </div>
        </div>
        <div className="mt-4 rounded-lg bg-white/80 p-3">
          <div className="flex items-start gap-2">
            <Lightbulb size={16} className="mt-0.5 shrink-0 text-indigo-600" />
            <p className="text-sm leading-6 text-gray-600">{step.content}</p>
          </div>
        </div>
      </div>
    );
  }

  if (step?.type === "activity") {
    const hasTitle = Boolean(step.activity?.title && step.activity.title !== "No activity selected");
    const personalPractice = isPersonalPractice(step.activity);
    const practiceSubtype = personalPractice ? getPersonalPracticeSubtype(step.activity) : "";
    const sectionTitle = hasTitle ? step.activity.title : (practiceSubtype || "Reflection");
    const sectionBadge = personalPractice ? "Personal Practice" : (hasTitle ? "Try this" : "Reflection");

    return (
      <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white">
            <Play size={16} className="text-emerald-600" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-medium uppercase tracking-wide text-emerald-600">{sectionBadge}</p>
              {practiceSubtype && (
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                  {practiceSubtype}
                </span>
              )}
            </div>
            <h3 className="mt-1 text-sm font-semibold text-gray-900">{sectionTitle}</h3>
          </div>
        </div>
        {!hasTitle && (
          <p className="mt-3 whitespace-pre-line text-sm leading-6 text-gray-700">{step.content}</p>
        )}
      </div>
    );
  }

  if (step?.type === "question" || step?.type === "practice_check") {
    const answerMatch = step.question?.match(/\bAnswer:\s*(true|false)\b/i);
    const question = answerMatch ? step.question.slice(0, answerMatch.index).trim() : step.question;

    return (
      <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={18} className="text-indigo-600" />
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Quick Check</p>
        </div>
        <p className="mt-4 text-sm font-medium leading-6 text-gray-800">{question}</p>
      </div>
    );
  }

  return step?.content ? (
    <p className="mt-4 whitespace-pre-line text-sm leading-6 text-gray-700">{step.content}</p>
  ) : null;
}

export default function ChatMessage({
  message,
  isLoading,
  onFlowMessage,
  onOpenActivity,
  selectedAnswers,
  startedActivityIds,
  onSuggestedQuestionSelect,
}) {
  const [activityResponse, setActivityResponse] = useState("");
  const [activityConfirmed, setActivityConfirmed] = useState(false);
  const {
    role,
    content,
    timestamp,
    flowAction,
    step,
    skill,
    flowHandled,
    assessment,
    assessmentStatus,
    duplicateSubmission,
    progressNotice,
    learningContent,
    learningObjective,
    contentAlreadyRead,
  } = message;
  const isUser = role === "user";
  const visibleFlowAction = flowAction;
  const selectedAnswer = selectedAnswers?.[message.id];
  const hasChosen = Boolean(selectedAnswer);
  const assessmentPresentation = getAssessmentPresentation(assessment, duplicateSubmission);
  const assessmentStatusLabel = getAssessmentStatusLabel(assessmentStatus);
  const isAssessmentSubmitting = visibleFlowAction === "practice" && hasChosen && isLoading;
  const emit = (text, options) => onFlowMessage?.(text, visibleFlowAction, message, options);
  const normalizedQuestionType = String(step?.question_type ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/([a-z])([A-Z])/g, "$1_$2");
  const isYesNoQuestion = normalizedQuestionType === "yes_no" || normalizedQuestionType === "yesno";
  const isMultipleChoiceQuestion = normalizedQuestionType === "multiple_choice";
  const hasApprovedActivity = Boolean(step?.activity?.id);
  const activityMode = step?.activity?.interaction_type
    || (step?.activity?.type === "reflection" ? "reflective" : "practical");

  if (isUser) {
    return (
      <div className="flex justify-end px-3 sm:px-4 py-2">
        <div className="chat-bubble-user max-w-[85%] sm:max-w-[70%] rounded-2xl rounded-br-xs px-4 py-3 text-white shadow-sm">
          <p className="whitespace-pre-line text-sm leading-relaxed">{content}</p>
          {timestamp && <p className="mt-1.5 text-[10px] text-right opacity-80">{timestamp}</p>}
        </div>
      </div>
    );
  }

  const isSuppressedReflectionAck = assessmentPresentation?.outcome === "reflective_acknowledged"
    && !progressNotice
    && !step
    && !visibleFlowAction
    && !assessmentStatusLabel
    && (
      !content?.trim()
      || (assessmentPresentation.detail && content.trim() === assessmentPresentation.detail.trim())
      || content.includes("Thank you for reflecting thoughtfully on this concept.")
    );

  if (isSuppressedReflectionAck) {
    return null;
  }

  return (
    <div className="flex justify-start items-start gap-2 sm:gap-2.5 px-3 sm:px-4 py-2">
      <div
        className="chat-ai-avatar flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-xs mt-0.5"
        aria-hidden="true"
      >
        <Sparkles size={15} />
      </div>
      <div className="chat-bubble-ai w-full min-w-0 max-w-[86%] sm:max-w-[74%] rounded-2xl rounded-tl-xs backdrop-blur-md text-gray-800 shadow-sm overflow-hidden">
        {content && !progressNotice && !(
          assessmentPresentation?.detail
          && content.trim() === assessmentPresentation.detail.trim()
        ) && (
          <div className="px-4 pt-4 text-sm leading-relaxed text-gray-700">
            <ReactMarkdown
              components={{
                h1: ({ children }) => (
                  <h1 className="mt-3 mb-1.5 text-base font-semibold text-gray-900 first:mt-0">{children}</h1>
                ),
                h2: ({ children }) => (
                  <h2 className="mt-3 mb-1.5 text-[15px] font-semibold text-gray-900 first:mt-0">{children}</h2>
                ),
                h3: ({ children }) => (
                  <h3 className="mt-2.5 mb-1 text-sm font-semibold text-gray-900 first:mt-0">{children}</h3>
                ),
                h4: ({ children }) => (
                  <h4 className="mt-2 mb-1 text-sm font-medium text-gray-900 first:mt-0">{children}</h4>
                ),
                p: ({ children }) => (
                  <p className="mb-2 last:mb-0 whitespace-pre-line">{children}</p>
                ),
                ul: ({ children }) => (
                  <ul className="my-2 list-disc pl-5 space-y-1">{children}</ul>
                ),
                ol: ({ children }) => (
                  <ol className="my-2 list-decimal pl-5 space-y-1">{children}</ol>
                ),
                li: ({ children }) => (
                  <li className="leading-relaxed">{children}</li>
                ),
                strong: ({ children }) => (
                  <strong className="font-semibold text-gray-900">{children}</strong>
                ),
                em: ({ children }) => (
                  <em className="italic">{children}</em>
                ),
                blockquote: ({ children }) => (
                  <blockquote className="my-2 border-l-2 border-indigo-300 pl-3 text-gray-600 italic">{children}</blockquote>
                ),
                code: ({ children }) => (
                  <code className="rounded bg-gray-100 px-1 py-0.5 text-xs font-mono text-gray-800">{children}</code>
                ),
              }}
            >
              {normalizeMarkdownText(content)}
            </ReactMarkdown>
          </div>
        )}
        <div className="px-4 pb-4">
          {progressNotice && (() => {
            const isIncomplete = progressNotice.variant === "incomplete_objective";
            return (
              <div
                className={`mt-3 rounded-xl border p-3.5 ${
                  isIncomplete
                    ? "border-amber-200/80 bg-amber-50/70"
                    : "border-emerald-200/80 bg-emerald-50/60"
                }`}
                role="status"
                aria-live="polite"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white shadow-xs ${
                      isIncomplete ? "text-amber-600" : "text-emerald-600"
                    }`}
                  >
                    {isIncomplete ? <Clock size={16} /> : <CheckCircle2 size={16} />}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-[11px] font-semibold uppercase tracking-wide ${
                        isIncomplete ? "text-amber-700" : "text-emerald-700"
                      }`}
                    >
                      {progressNotice.eyebrow || (isIncomplete ? "Objective Progress" : "Step Completed")}
                    </p>
                    {progressNotice.title && (
                      <h4 className="mt-0.5 text-sm font-semibold text-gray-900">
                        {progressNotice.title}
                      </h4>
                    )}
                    <p className="mt-1 text-sm leading-relaxed text-gray-700">
                      {progressNotice.detail || content}
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}
          {isAssessmentSubmitting && (
            <p className="mt-3 text-xs font-medium text-indigo-600" role="status" aria-live="polite">
              Checking your answer…
            </p>
          )}
          {assessmentPresentation && assessmentPresentation.outcome !== "reflective_acknowledged" && (
            <div
              className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/60 p-3"
              data-assessment-outcome={assessmentPresentation.outcome}
              role="status"
              aria-live="polite"
            >
              <p className="text-xs font-semibold text-indigo-700">{assessmentPresentation.title}</p>
              {assessmentPresentation.detail && (
                <p className="mt-1 whitespace-pre-line text-sm leading-6 text-gray-700">
                  {assessmentPresentation.detail}
                </p>
              )}
              {assessmentPresentation.objectiveCompleted && (
                <p className="mt-2 text-xs font-semibold text-emerald-700">Learning objective completed.</p>
              )}
              {assessmentPresentation.duplicateSubmission && (
                <p className="mt-2 text-xs text-gray-600">This result was already recorded.</p>
              )}
            </div>
          )}
          {assessmentStatusLabel && (
            <p className="mt-3 text-xs text-gray-600" role="status">
              {assessmentStatusLabel}
            </p>
          )}
          <StepContent step={step} skill={skill} />

          {visibleFlowAction === "learn" && <p className="mt-4 text-sm font-medium text-gray-800">Would you like to read the lesson content for this skill and objective? Choose Yes to preview the lesson content, or No to ask for clarification.</p>}
          {visibleFlowAction === "understanding" && <p className="mt-4 text-sm font-medium text-gray-800">Does this explanation make sense so far? Choose Yes to continue, or No to ask for clarification.</p>}
          {(visibleFlowAction === "learn" || visibleFlowAction === "understanding") && (
            <div className="chat-choice-group mt-4 flex flex-wrap items-center gap-3" role="group" aria-label="Confirmation choices">
              <ActionButton
                disabled={flowHandled || hasChosen || isLoading}
                isChosen={selectedAnswer === "Yes"}
                hasChosen={hasChosen}
                variant="yes"
                ariaLabel="Yes, continue"
                onClick={() => emit("Yes")}
              >
                <Check size={14} className="shrink-0" />
                <span>Yes</span>
              </ActionButton>
              <span className="sr-only"> </span>
              <ActionButton
                disabled={flowHandled || hasChosen || isLoading}
                secondary
                isChosen={selectedAnswer === "No"}
                hasChosen={hasChosen}
                variant="no"
                ariaLabel="No, ask for clarification"
                onClick={() => emit("No")}
              >
                <X size={14} className="shrink-0" />
                <span>No</span>
              </ActionButton>
            </div>
          )}

          {visibleFlowAction === "content_preview" && (() => {
            const skillTitle = (skill?.skill_title || skill?.title || "").replace(/^Skill\s*\d+\s*:\s*/i, "").trim();
            const objectiveTitle = learningObjective?.objective_title || learningObjective?.title || "";
            const items = Array.isArray(learningContent) ? learningContent : [];
            const isRead = Boolean(contentAlreadyRead || flowHandled || hasChosen);
            return (
              <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white">
                      <BookOpen size={17} className="text-indigo-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-indigo-600">
                        {skillTitle || "Lesson Content"}
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-gray-900">
                        {objectiveTitle || "Learning Objective"}
                      </h3>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isRead
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-indigo-100 text-indigo-700"
                    }`}
                  >
                    {isRead ? "Read ✓" : "Lesson Content"}
                  </span>
                </div>

                {items.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {items.map((item, idx) => (
                      <div
                        key={item.item_id || idx}
                        className="rounded-lg border border-indigo-100/80 bg-white/90 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {item.title && (
                            <h4 className="text-sm font-semibold text-gray-900">{item.title}</h4>
                          )}
                          {item.category && (
                            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                              {item.category}
                            </span>
                          )}
                        </div>
                        {Array.isArray(item.sections) && item.sections.length > 0 ? (
                          <div className="space-y-2.5">
                            {item.sections.map((sec, sIdx) => (
                              <div key={sIdx} className="rounded-lg bg-gray-50/80 p-3 space-y-1">
                                {sec.heading && (
                                  <h5 className="text-xs font-semibold text-gray-900">{sec.heading}</h5>
                                )}
                                {sec.content && (
                                  <p className="whitespace-pre-line text-sm leading-6 text-gray-700">
                                    {sec.content}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {buildLearningContentBlocks(item).map((block) => (
                              block.type === "paragraph" ? (
                                <p key={block.key} className="whitespace-pre-line text-sm leading-6 text-gray-700">
                                  {block.text}
                                </p>
                              ) : (
                                <div key={block.key} className="space-y-2">
                                  {block.images.map((img, imgIdx) => {
                                    const src = resolvePdfImageUrl(img.imageUrl);
                                    if (!src) return null;
                                    return (
                                      <figure key={`${block.key}-${img.imageId || imgIdx}`} className="rounded-lg border border-gray-100 bg-gray-50 p-2">
                                        <img
                                          src={src}
                                          alt={img.alt || img.caption || item.title || "Lesson illustration"}
                                          loading="lazy"
                                          className="max-h-64 w-full rounded object-contain"
                                        />
                                        {img.caption && (
                                          <figcaption className="mt-1 text-xs text-gray-500">{img.caption}</figcaption>
                                        )}
                                      </figure>
                                    );
                                  })}
                                </div>
                              )
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-gray-600">
                    No additional lesson text is available for this objective.
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <ActionButton
                    disabled={flowHandled || hasChosen || isLoading}
                    isChosen={isRead}
                    variant="yes"
                    ariaLabel="Mark as Read"
                    onClick={() => emit(contentAlreadyRead ? "Continue" : "I've finished reading")}
                  >
                    <Check size={14} className="shrink-0" />
                    <span>
                      {flowHandled || hasChosen
                        ? "Marked as Read ✓"
                        : contentAlreadyRead
                          ? "Already Read · Continue"
                          : "Mark as Read"}
                    </span>
                  </ActionButton>
                </div>
              </div>
            );
          })()}

          {visibleFlowAction === "personal_practice_invite" && (
            <div className="chat-choice-group mt-4 flex flex-wrap items-center gap-3" role="group" aria-label="Personal Practice invitation choices">
              <ActionButton
                disabled={flowHandled || hasChosen || isLoading}
                isChosen={selectedAnswer === "Yes"}
                hasChosen={hasChosen}
                variant="yes"
                ariaLabel="Yes, try Personal Practice"
                onClick={() => emit("Yes")}
              >
                <Check size={14} className="shrink-0" />
                <span>Yes</span>
              </ActionButton>
              <span className="sr-only"> </span>
              <ActionButton
                disabled={flowHandled || hasChosen || isLoading}
                secondary
                isChosen={selectedAnswer === "No"}
                hasChosen={hasChosen}
                variant="no"
                ariaLabel="No, skip Personal Practice"
                onClick={() => emit("No")}
              >
                <X size={14} className="shrink-0" />
                <span>No</span>
              </ActionButton>
            </div>
          )}

          {visibleFlowAction === "followup_confirm" && (
            <div className="chat-choice-group mt-4 flex flex-wrap items-center gap-3" role="group" aria-label="Activity continuation choices">
              <ActionButton
                disabled={flowHandled || hasChosen || isLoading}
                isChosen={selectedAnswer === "Yes, let's continue"}
                hasChosen={hasChosen}
                variant="yes"
                ariaLabel="Yes, let's continue"
                onClick={() => emit("Yes, let's continue")}
              >
                <Check size={14} className="shrink-0" />
                <span>Yes, let&apos;s continue</span>
              </ActionButton>
              <ActionButton
                disabled={flowHandled || hasChosen || isLoading}
                secondary
                isChosen={selectedAnswer === "I'll do it later"}
                hasChosen={hasChosen}
                variant="no"
                ariaLabel="I'll do it later"
                onClick={() => emit("I'll do it later")}
              >
                <X size={14} className="shrink-0" />
                <span>I&apos;ll do it later</span>
              </ActionButton>
            </div>
          )}

          {visibleFlowAction === "activity" && (() => {
            const targetActivity = message?.recommendedActivity || step?.activity || null;
            const isVideoItem = Boolean(
              targetActivity && (
                String(targetActivity.type || "").toLowerCase() === "video"
                || String(message?.progressItemType || "").toLowerCase() === "video"
              )
            );
            return (
              <p className="mt-4 text-sm font-medium text-gray-800">
                {hasApprovedActivity
                  ? isVideoItem
                    ? flowHandled || hasChosen
                      ? "Video completed. You can review or watch it again anytime."
                      : "Open the video to watch and complete this step."
                    : flowHandled || hasChosen
                      ? "Activity completed. You can review or try it again anytime."
                      : "Open the activity to read the scenario and complete this step."
                  : "Think about the prompt and share a short reflection."}
              </p>
            );
          })()}
          {visibleFlowAction === "activity" && hasApprovedActivity && (() => {
            const btnState = getActivityButtonState(
              { ...message, flowHandled: Boolean(flowHandled || hasChosen) },
              startedActivityIds,
            );
            return (
              <div className="mt-4 flex items-center gap-2">
                <ActionButton
                  disabled={isLoading}
                  isChosen={btnState.status === "completed"}
                  onClick={() => onOpenActivity?.(message)}
                >
                  <Play size={14} />
                  {btnState.label}
                </ActionButton>
              </div>
            );
          })()}
          {visibleFlowAction === "activity"
            && !hasApprovedActivity && (
              <form
                className="mt-4 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const response = activityResponse.trim();
                  if (!response || (activityMode === "combined" && !activityConfirmed)) return;
                  emit(response, {
                    activitySubmission: hasApprovedActivity,
                    activityResponse: response,
                    activityConfirmation: (activityMode === "combined" && activityConfirmed) || !hasApprovedActivity,
                  });
                }}
              >
                <label className="sr-only" htmlFor={`activity-response-${message.id}`}>
                  Your reflection
                </label>
                <textarea
                  id={`activity-response-${message.id}`}
                  value={activityResponse}
                  onChange={(event) => setActivityResponse(event.target.value)}
                  disabled={flowHandled || isLoading}
                  required={hasApprovedActivity}
                  rows={3}
                  maxLength={1000}
                  placeholder="Write a short reflection..."
                  className="w-full rounded-lg border border-gray-200 p-3 text-sm leading-6 text-gray-700 focus:border-indigo-400 focus:outline-none"
                />
                {activityMode === "combined" && hasApprovedActivity && (
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={activityConfirmed}
                      onChange={(event) => setActivityConfirmed(event.target.checked)}
                      disabled={flowHandled || isLoading}
                    />
                    I&apos;ve completed the practice
                  </label>
                )}
                <div className="flex items-center gap-2">
                  <ActionButton
                    buttonType="submit"
                    disabled={flowHandled || isLoading || !activityResponse.trim() || (activityMode === "combined" && hasApprovedActivity && !activityConfirmed)}
                    isAnswer
                  >
                    <Check size={14} />Submit reflection
                  </ActionButton>
                  {!hasApprovedActivity && (
                    <ActionButton
                      disabled={flowHandled || hasChosen || isLoading}
                      secondary
                      variant="no"
                      onClick={() => emit("Continue to quick check")}
                    >
                      Continue
                    </ActionButton>
                  )}
                </div>
              </form>
            )}

          {visibleFlowAction === "complete" && (
            <ActionButton disabled={flowHandled || isLoading} onClick={() => emit("I've completed it.")}><CheckCircle2 size={14} />I&apos;ve completed it</ActionButton>
          )}

          {visibleFlowAction === "objective" && (() => {
            const nextObjectiveTitle = message.nextObjective?.title
              || message.nextObjective?.objective_title
              || message.nextObjective?.name;
            const previewQuestions = normalizeSuggestedQuestions(message.previewQuestions, 4);
            return (
              <section
                className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5"
                aria-label="Up next"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">Up Next</p>
                {nextObjectiveTitle && (
                  <h4 className="mt-0.5 text-sm font-semibold text-gray-900">{nextObjectiveTitle}</h4>
                )}
                {skill?.title && <p className="mt-0.5 text-xs text-gray-500">{skill.title}</p>}
                {previewQuestions.length > 0 && (
                  <div className="mt-3">
                    <p className="suggested-questions-title mb-2 flex items-center gap-1.5 text-xs font-semibold">
                      <Sparkles size={14} aria-hidden="true" />
                      Suggested questions
                    </p>
                    <div className="flex flex-col gap-2">
                      {previewQuestions.map((question) => (
                        <button
                          key={question}
                          type="button"
                          disabled={isLoading}
                          onClick={() => onSuggestedQuestionSelect?.(question)}
                          className="chat-suggested-question-btn w-full max-w-full whitespace-normal break-words rounded-lg border px-3 py-2 text-left text-sm leading-5 transition-all hover:shadow-xs disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--app-accent)]"
                        >
                          {question}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-3">
                  <ActionButton disabled={flowHandled || isLoading} onClick={() => emit("Explore next objective")}>
                    <Sparkles size={14} />{flowHandled ? "Objective started" : "Explore next objective"}
                  </ActionButton>
                </div>
              </section>
            );
          })()}

          {visibleFlowAction === "practice" && (
            isMultipleChoiceQuestion ? (
              <div className="mt-4 flex flex-col gap-2" role="group" aria-label="Multiple-choice answer">
                {(Array.isArray(step?.options) ? step.options : []).map((option) => (
                  <ActionButton
                    key={option}
                    disabled={flowHandled || hasChosen || isLoading}
                    isChosen={selectedAnswer === option}
                    hasChosen={hasChosen}
                    isAnswer
                    onClick={() => emit(option)}
                  >
                    {option}
                  </ActionButton>
                ))}
              </div>
            ) : (
              <div className="chat-choice-group mt-4 flex items-center gap-3" role="group" aria-label={isYesNoQuestion ? "Yes or no answer" : "True or false answer"}>
                <ActionButton
                  disabled={flowHandled || hasChosen || isLoading}
                  isChosen={selectedAnswer === (isYesNoQuestion ? "Yes" : "True")}
                  hasChosen={hasChosen}
                  variant="yes"
                  ariaLabel={isYesNoQuestion ? "Answer Yes" : "Answer True"}
                  onClick={() => emit(isYesNoQuestion ? "Yes" : "True")}
                >
                  <Check size={14} className="shrink-0" />{isYesNoQuestion ? "Yes" : "True"}
                </ActionButton>
                <span className="sr-only"> </span>
                <ActionButton
                  disabled={flowHandled || hasChosen || isLoading}
                  secondary
                  isChosen={selectedAnswer === (isYesNoQuestion ? "No" : "False")}
                  hasChosen={hasChosen}
                  variant="no"
                  ariaLabel={isYesNoQuestion ? "Answer No" : "Answer False"}
                  onClick={() => emit(isYesNoQuestion ? "No" : "False")}
                >
                  <X size={14} className="shrink-0" />{isYesNoQuestion ? "No" : "False"}
                </ActionButton>
              </div>
            )
          )}

          {timestamp && <p className="mt-2 text-[10px] text-gray-400">{timestamp}</p>}
        </div>
      </div>
    </div>
  );
}
