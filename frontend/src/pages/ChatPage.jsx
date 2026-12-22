//src/pages/ChatPage.jsx
import { useState, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChatWindow from "../components/chat/ChatWindow";
import useAuthStore from "../store/authStore";
import useChatStore from "../store/chatStore";
import { createConversation, getConversation, getSafetyStatus, sendMessage, submitSafetyScreening } from "../api/chatApi";
import { completeItem, getOverallProgress, getProgress } from "../api/progressApi";
import { getSkill, getSkills } from "../api/contentApi";
import {
  buildIncompleteObjectiveGuidance,
  buildObjectiveStartFallbackMessage,
  buildObjectiveStartPrompt,
  findNextObjective,
  idOf,
  resolveNextObjectivePreview,
  titleOf,
  validateNextObjectiveResponse,
} from "../utils/nextObjective";
import {
  findActiveQuickCheckMessage,
  resolveQuickCheckSubmission,
} from "../utils/quickCheck";
import { findVerifiedReflectionAssessment } from "../utils/reflectionAssessment";
import {
  buildPersonalPracticePreview,
  extractCompletedItemIds,
  findActiveFollowupConfirmMessage,
  findActivePersonalPracticeInviteMessage,
  findMissingObjectiveActivityOrVideo,
  findObjectivePersonalPractice,
  getUnreadLearningContentItems,
  isPositiveFollowupConfirmation,
  isPostponeFollowupResponse,
  resolveCanonicalLearningContent,
  resolveFollowupChoice,
  resolvePostActivityTransition,
  resolveStep3Entry,
  shouldRestoreDeferredActivity,
  shouldRestoreSessionFlow,
} from "../utils/chatbotStepFlow";
import {
  AlignJustify,
  AlignLeft,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  Send,
} from "lucide-react";
import { useVoiceInput } from "../hooks/useVoiceInput";
import "./ChatPages.css";
import ActivityPopupModal from "../components/chat/ActivityPopupModal";
import SafetyGate from "../components/chat/SafetyGate";
import { isActivityDataComplete, isPersonalPractice, resolveContentActivityFromSkill, resolveModalActivity } from "../utils/embeddedActivityMeta";
import { getSafetyGateMode, isSafetyBlocked } from "../utils/safetyStatus";
import { normalizeSuggestedQuestions } from "../utils/suggestedQuestions";

// Backend returns the student's full name at user.name (e.g. "Jane Doe").
// This pulls just the first token for the greeting store, falling back
// to username, then null.
function getFirstName(user) {
  if (user?.name) {
    const first = user.name.trim().split(/\s+/)[0];
    if (first) return first;
  } 
}

const ts = () =>
  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// Redesigned Slim Message Composer with integrated Short/Long controls
function ChatInputArea({ onSend, isLoading, disabled, answerStyle, onAnswerStyleChange }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const textareaRef = useRef(null);
  const composerDisabled = isLoading || disabled;

  const {
    isRecording,
    error: voiceError,
    toggleRecording,
    stopRecording,
    clearError: clearVoiceError,
  } = useVoiceInput({
    value: text,
    onTranscriptChange: setText,
    disabled: composerDisabled,
  });

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = text ? `${Math.min(ta.scrollHeight, 120)}px` : "auto";
  }, [text]);

  const submit = () => {
    if (!text.trim() || composerDisabled) return;
    if (isRecording) {
      stopRecording();
    }
    clearVoiceError();
    onSend(text.trim(), answerStyle);
    setText("");
  };

  const handleInput = (e) => {
    if (voiceError) clearVoiceError();
    setText(e.target.value);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="chat-composer-box w-full rounded-xl sm:rounded-2xl px-2.5 py-1.5 sm:px-3 sm:py-2 transition-all">
      {/* Multiline textarea with auto-expansion */}
      <textarea
        ref={textareaRef}
        value={text}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        placeholder={t("chat.placeholderTutor")}
        rows={1}
        disabled={composerDisabled}
        className="w-full resize-none outline-none text-sm font-normal sm:font-medium text-gray-900 placeholder-gray-500 bg-transparent leading-relaxed max-h-24 overflow-y-auto px-1 py-0"
        style={{ minHeight: 22 }}
        aria-label={t("chat.yourMessage")}
      />

      {/* Inside composer controls row: Short/Long selector on left, Mic + Send on right */}
      <div className="flex items-center justify-between pt-1 mt-0.5 border-t border-white/40">
        {/* Integrated Response Length Selector */}
        <div className="chat-response-style flex items-center gap-1.5" role="group" aria-label="Response style">
          <span className="chat-response-style__label text-[10px] font-semibold text-gray-500 hidden sm:inline uppercase tracking-wider">
            Response:
          </span>
          <div className="chat-response-style__options inline-flex items-center gap-1 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => onAnswerStyleChange("short")}
              aria-pressed={answerStyle === "short"}
              title="Short responses: concise and direct"
              className={`chat-response-style__option flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-all ${
                answerStyle === "short"
                  ? "chat-response-style__option--active"
                  : ""
              }`}
            >
              <AlignLeft size={12} className="shrink-0" />
              <span>Short</span>
            </button>
            <span className="sr-only"> </span>
            <button
              type="button"
              onClick={() => onAnswerStyleChange("long")}
              aria-pressed={answerStyle === "long"}
              title="Long responses: detailed and comprehensive"
              className={`chat-response-style__option flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-all ${
                answerStyle === "long"
                  ? "chat-response-style__option--active"
                  : ""
              }`}
            >
              <AlignJustify size={12} className="shrink-0" />
              <span>Long</span>
            </button>
          </div>
        </div>

        {/* Action icons: Microphone and Send */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isRecording && (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-red-600 bg-red-50/90"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
              <span className="hidden xs:inline sm:inline">Listening...</span>
            </span>
          )}
          <button
            type="button"
            onClick={toggleRecording}
            disabled={composerDisabled}
            className={`chat-input-row__mic inline-flex items-center justify-center w-7 h-7 rounded-lg transition-colors ${
              isRecording
                ? "chat-input-row__mic--recording text-red-600 bg-red-50 hover:bg-red-100 ring-2 ring-red-400/50 animate-pulse"
                : "text-gray-500 hover:text-indigo-600 hover:bg-white/50"
            } ${composerDisabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            aria-label={isRecording ? "Stop recording" : "Use microphone"}
            aria-pressed={isRecording}
            title={isRecording ? "Stop recording" : "Use microphone"}
          >
            <Mic size={14} />
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!text.trim() || composerDisabled}
            aria-label="Send message"
            title="Send message"
            className={`chat-input-row__send inline-flex items-center justify-center w-7 h-7 rounded-lg transition-all ${
              text.trim() && !composerDisabled
                ? "bg-gradient-to-r from-indigo-500 to-indigo-600 text-white hover:from-indigo-600 hover:to-indigo-700 shadow-xs active:scale-95 cursor-pointer"
                : "bg-gray-200/50 text-gray-400 cursor-not-allowed"
            }`}
          >
            <Send size={13} className="translate-x-px" />
          </button>
        </div>
      </div>

      {voiceError && (
        <p
          role="alert"
          className="mt-1 px-1 text-[11px] font-medium text-red-600 leading-snug"
        >
          {voiceError}
        </p>
      )}
    </div>
  );
}

// Main Page

export default function ChatPage() {
  const { t } = useTranslation();
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [suggestedQuestions, setSuggestedQuestions] = useState([]);
  const [safetyStatus, setSafetyStatus] = useState(null);
  const [screeningLoading, setScreeningLoading] = useState(false);
  const [screeningError, setScreeningError] = useState("");
  const [activeActivityMessage, setActiveActivityMessage] = useState(null);
  const [activityModalSubmitting, setActivityModalSubmitting] = useState(false);
  const [activityModalError, setActivityModalError] = useState("");
  const [startedActivityIds, setStartedActivityIds] = useState(() => new Set());
  const recommendationKeys = useRef(new Set());
  const completedItemIdsRef = useRef(new Set());
  const recommendedItemIdsRef = useRef(new Set());
  const activityCompletionInFlight = useRef(new Set());
  const pendingReflectionCompletions = useRef(new Map());
  const handledFlowMessageIdsRef = useRef(new Set());
  const requestInFlight = useRef(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const {
    conversationId,
    messages,
    answerStyle,
    setAnswerStyle,
    addMessage,
    markMessageHandled,
    isLoading,
    setLoading,
    setGreetingName,
    setStudentId,
    startNewChat,
    loadConversation,
  } = useChatStore();

  const firstName = getFirstName(user);

  useEffect(() => {
    const sid = user?.student_id || user?.id || null;
    if (sid) setStudentId(sid);
  }, [user, setStudentId]);

  useEffect(() => {
    const requestedConvId = searchParams.get("conversationId");
    if (!requestedConvId || !requestedConvId.trim()) return;
    const convKey = requestedConvId.trim();
    let active = true;
    Promise.all([
      getConversation(convKey),
      user ? getOverallProgress().catch(() => null) : Promise.resolve(null),
    ])
      .then(([data, progressData]) => {
        if (!active || !data) return;
        if (progressData) {
          extractCompletedItemIds(progressData).forEach((cid) => completedItemIdsRef.current.add(cid));
        }
        const savedInteractions = Array.isArray(data.messages) ? data.messages : [];
        const restoredMessages = [];
        savedInteractions.forEach((item, index) => {
          const isGenericReflectionAck = item.assessment_result?.outcome === "reflective_acknowledged"
            && (
              item.assessment_result?.objective_completion_eligible === false
              || (typeof item.response === "string" && item.response.includes("Thank you for reflecting thoughtfully on this concept."))
            );
          const prevItem = index > 0 ? savedInteractions[index - 1] : null;
          const isDuplicateReflectionFeedbackQuestion = Boolean(
            prevItem?.assessment_result?.outcome === "reflective_acknowledged"
            && typeof item.question === "string"
            && typeof prevItem.question === "string"
            && item.question.trim() === prevItem.question.replace(/^\s*Reflection:\s*/i, "").trim(),
          );
          const itemTime = item.timestamp
            ? new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : ts();
          if (item.question && !isDuplicateReflectionFeedbackQuestion) {
            restoredMessages.push({
              id: `restored-user-${index}-${Date.now()}`,
              role: "user",
              content: item.question,
              timestamp: itemTime,
            });
          }
          if (item.response && !isGenericReflectionAck) {
            const steps = Array.isArray(item.learning_steps)
              ? item.learning_steps
              : [];
            const isLastInteraction = index === savedInteractions.length - 1;
            const hasFlow = steps.length > 0 && Boolean(item.selected_skill?.id);
            restoredMessages.push({
              id: `restored-assistant-${index}-${Date.now()}`,
              role: "assistant",
              content: typeof item.response === "string"
                ? item.response
                : steps[0]?.content || JSON.stringify(item.response),
              timestamp: itemTime,
              emotion: item.detected_emotion || "calm",
              status: item.status,
              assessment: item.assessment_result || undefined,
              assessmentSubmissionType: item.assessment_result?.metadata?.submission_type,
              interactionId: item.interaction_id || null,
              skill: item.selected_skill || null,
              learningObjective: item.learning_objective || null,
              recommendedActivity: item.recommended_activity || null,
              followupActivity: item.followup_activity || null,
              personalPracticeCompleted: Boolean(item.personal_practice_completed),
              progressItemId: item.recommended_activity?.progress_item_id || null,
              progressObjectiveId: item.recommended_activity?.progress_objective_id || null,
              progressItemType: item.recommended_activity?.progress_item_type || null,
              flowAction: hasFlow ? "learn" : undefined,
              flowIndex: hasFlow ? 0 : undefined,
              flowHandled: hasFlow ? !isLastInteraction : undefined,
              learningSteps: hasFlow ? steps : undefined,
            });
          }
        });
        try {
          const savedFlowRaw = sessionStorage.getItem(`empathy_chat_flow_${convKey}`);
          const deferredRaw = sessionStorage.getItem(`empathy_deferred_activity_${convKey}`);
          if (savedFlowRaw && restoredMessages.length > 0) {
            const savedFlow = JSON.parse(savedFlowRaw);
            if (!shouldRestoreSessionFlow(savedFlow, completedItemIdsRef.current)) {
              sessionStorage.removeItem(`empathy_chat_flow_${convKey}`);
            } else {
              const lastAssistantIdx = [...restoredMessages].reverse().findIndex((m) => m.role === "assistant");
              if (lastAssistantIdx !== -1 && savedFlow?.flowAction) {
                const targetIdx = restoredMessages.length - 1 - lastAssistantIdx;
                const baseMsg = restoredMessages[targetIdx];
                restoredMessages[targetIdx] = { ...baseMsg, flowHandled: true };
                restoredMessages.push({
                  ...baseMsg,
                  id: `restored-flow-${Date.now()}`,
                  content: savedFlow.content || baseMsg.content,
                  flowHandled: false,
                  flowAction: savedFlow.flowAction,
                  flowIndex: savedFlow.flowIndex ?? baseMsg.flowIndex,
                  step: savedFlow.step || baseMsg.learningSteps?.[savedFlow.flowIndex] || baseMsg.step,
                  skill: savedFlow.skill || baseMsg.skill,
                  learningObjective: savedFlow.learningObjective || baseMsg.learningObjective,
                  learningContent: savedFlow.learningContent || baseMsg.learningContent,
                  contentAlreadyRead: Boolean(savedFlow.contentAlreadyRead),
                  recommendedActivity: savedFlow.recommendedActivity ?? null,
                  followupActivity: savedFlow.followupActivity ?? baseMsg.followupActivity ?? null,
                  personalPracticeCompleted: Boolean(savedFlow.personalPracticeCompleted),
                  isPracticeReattempt: Boolean(savedFlow.isPracticeReattempt),
                  progressItemId: savedFlow.recommendedActivity?.progress_item_id || savedFlow.recommendedActivity?.id || baseMsg.progressItemId,
                  progressObjectiveId: savedFlow.recommendedActivity?.progress_objective_id || savedFlow.recommendedActivity?.objective_id || baseMsg.progressObjectiveId,
                  progressItemType: savedFlow.recommendedActivity?.progress_item_type || savedFlow.recommendedActivity?.type || baseMsg.progressItemType,
                });
              }
            }
          } else if (deferredRaw && restoredMessages.length > 0) {
            const deferred = JSON.parse(deferredRaw);
            if (!shouldRestoreDeferredActivity(deferred, completedItemIdsRef.current)) {
              sessionStorage.removeItem(`empathy_deferred_activity_${convKey}`);
            } else {
              const deferredAct = deferred.activity;
              const lastAssistantIdx = [...restoredMessages].reverse().findIndex((m) => m.role === "assistant");
              const baseMsg = lastAssistantIdx !== -1 ? restoredMessages[restoredMessages.length - 1 - lastAssistantIdx] : {};
              restoredMessages.push({
                ...baseMsg,
                id: `restored-deferred-${Date.now()}`,
                role: "assistant",
                content: `Welcome back! You still have "${deferredAct.title || "a required learning activity"}" pending for this objective. Would you like to continue with ${deferredAct.title || "it"} now? You can start it now or continue it later.`,
                flowHandled: false,
                flowAction: "followup_confirm",
                recommendedActivity: null,
                followupActivity: deferredAct,
                personalPracticeCompleted: true,
              });
            }
          }
        } catch {
          // Ignore malformed session flow snapshot
        }
        loadConversation(
          convKey,
          restoredMessages,
          firstName || "there",
          data.conversation?.answer_style || null,
        );
        setSelectedAnswers({});
        setSuggestedQuestions([]);
        recommendationKeys.current.clear();
      })
      .catch((err) => {
        console.warn("[chat-reopen] could not load conversation", err);
      });

  return () => { active = false; };
  }, [searchParams, loadConversation, firstName, user]);

  const handleNewChat = () => {
    const nextConvId = startNewChat(firstName || "there");
    setSelectedAnswers({});
    setSuggestedQuestions([]);
    setStartedActivityIds(new Set());
    recommendationKeys.current.clear();
    recommendedItemIdsRef.current.clear();
    activityCompletionInFlight.current.clear();
    pendingReflectionCompletions.current.clear();
    requestInFlight.current = false;
    if (searchParams.has("conversationId")) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("conversationId");
      setSearchParams(nextParams, { replace: true });
    }
    createConversation({ conversationId: nextConvId, title: "New Chat", mode: "unified" }).catch(() => {});
  };

  // Personalize the seeded greeting once the user's name is known
  // (it's created generically at store-init time, before login happens).
  useEffect(() => {
    if (firstName) setGreetingName(firstName);
  }, [firstName, setGreetingName]);

  useEffect(() => {
    pendingReflectionCompletions.current.clear();
  }, [conversationId]);

  useEffect(() => {
    let active = true;
    getSafetyStatus()
      .then((status) => {
        if (active && isSafetyBlocked(status)) {
          setSafetyStatus(status);
        }
      })
      .catch(() => {});

    return () => { active = false; };
  }, []);

  useEffect(() => {
    const sid = user?.student_id || user?.id;
    if (!sid) return undefined;
    let active = true;
    getOverallProgress()
      .then((data) => {
        if (!active || !data) return;
        extractCompletedItemIds(data).forEach((cid) => completedItemIdsRef.current.add(cid));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [user]);

  const handleRefreshSafetyStatus = async () => {
    setScreeningLoading(true);
    setScreeningError("");
    try {
      const status = await getSafetyStatus();
      if (isSafetyBlocked(status)) {
        setSafetyStatus(status);
      } else {
        setSafetyStatus(null);
      }
    } catch (error) {
      setScreeningError(
        error?.response?.data?.error || "Could not refresh safety status. Please try again.",
      );
    } finally {
      setScreeningLoading(false);
    }
  };

  const handleSafetyScreening = async (answers) => {
    setScreeningLoading(true);
    setScreeningError("");
    try {
      const status = await submitSafetyScreening(answers);
      if (status.access_restored) {
        setSafetyStatus(null);
      } else {
        setSafetyStatus(status);
      }
    } catch (error) {
      setScreeningError(
        error?.response?.data?.error || "The screening could not be saved. Please try again.",
      );
    } finally {
      setScreeningLoading(false);
    }
  };

  const createId = () => Date.now() + Math.random();

  const addUserMessage = (content) => {
    addMessage({ id: createId(), role: "user", content, timestamp: ts() });
  };

  const addLearningResponse = (res, introduction = "") => {
    const learningContext = res.learning_context || res;
    const skill = learningContext.skill;
    const learningObjective = learningContext.learning_objective
      || learningContext.learningObjective;
    const recommendedActivity = learningContext.recommended_activity
      || learningContext.recommendedActivity
      || res.recommendedActivity
      || null;
    const followupActivity = learningContext.followup_activity
      || learningContext.followupActivity
      || res.followupActivity
      || null;
    const personalPracticeCompleted = Boolean(
      learningContext.personal_practice_completed
      ?? learningContext.personalPracticeCompleted
      ?? res.personalPracticeCompleted,
    );
    const progressRecommendation = learningContext.progress_recommendation
      || learningContext.progressRecommendation;
    const steps = Array.isArray(res.steps)
      ? res.steps
      : [];
    const learningContent = Array.isArray(learningContext.learning_content)
      ? learningContext.learning_content
      : (Array.isArray(learningObjective?.learning_content) ? learningObjective.learning_content : []);
    const hasLearningFlow = steps.length > 0 && Boolean(skill?.id);

    addMessage({
      id: createId(),
      role: "assistant",
      content: [
        introduction,
        res.message || res.response || res.educational_response || steps[0]?.content || learningContext.message,
      ].filter(Boolean).join("\n\n"),
      timestamp: ts(),
      emotion: res.emotion ?? "calm",
      status: res.status,
      activeAgent: res.active_agent,
      assessment: res.assessment,
      assessmentStatus: res.assessment_status || learningContext.status,
      duplicateSubmission: res.duplicate_submission === true,
      skill,
      topic: learningContext.topic,
      learningObjective,
      learningContent,
      nextIncompleteObjective: learningContext.next_incomplete_objective
        || learningContext.nextIncompleteObjective,
      progressRecommendation,
      recommendedActivity,
      followupActivity,
      personalPracticeCompleted,
      progressItemId: recommendedActivity?.progress_item_id
        ?? res.progressItemId
        ?? null,
      progressObjectiveId: recommendedActivity?.progress_objective_id
        ?? res.progressObjectiveId
        ?? null,
      progressItemType: recommendedActivity?.progress_item_type
        ?? res.progressItemType
        ?? null,
      sourcePage: learningContext.source_page || learningContext.sourcePage,
      interactionId: res.interactionId || res.interaction_id,
      flowAction: hasLearningFlow ? "learn" : undefined,
      flowIndex: hasLearningFlow ? 0 : undefined,
      learningSteps: hasLearningFlow ? steps : undefined,
    });

    return learningObjective;
  };

  const addAssessmentResponse = (
    res,
    sourceMessage = null,
    submittedAnswer = "",
    isQuickCheckSubmission = false,
  ) => {
    if (sourceMessage) {
      markMessageHandled(sourceMessage.id);
      if (isQuickCheckSubmission) {
        setSelectedAnswers((prev) => ({ ...prev, [sourceMessage.id]: submittedAnswer }));
      }
    }

    const assessment = res.assessment;
    const canRetry = Boolean(
      isQuickCheckSubmission
      && sourceMessage
      && assessment
      && assessment.suggested_next_step === "retry"
      && ["incorrect", "partially_correct"].includes(assessment.outcome),
    );
    const responseMessage = {
      id: createId(),
      role: "assistant",
      content: res.message || res.response || res.educational_response || "",
      timestamp: ts(),
      activeAgent: res.active_agent,
      assessment,
      assessmentStatus: res.assessment_status || res.learning_context?.status,
      assessmentSubmissionType: res.assessment_submission_type
        || assessment?.metadata?.submission_type
        || null,
      interactionId: res.interactionId || res.interaction_id || null,
      duplicateSubmission: res.duplicate_submission === true,
    };

    if (canRetry) {
      responseMessage.skill = sourceMessage.skill;
      responseMessage.step = sourceMessage.step;
      responseMessage.flowAction = "practice";
      responseMessage.flowIndex = sourceMessage.flowIndex;
      responseMessage.learningSteps = sourceMessage.learningSteps;
      responseMessage.learningObjective = sourceMessage.learningObjective;
      responseMessage.interactionId = sourceMessage.interactionId;
      responseMessage.progressItemId = sourceMessage.progressItemId;
      responseMessage.progressObjectiveId = sourceMessage.progressObjectiveId;
      responseMessage.progressItemType = sourceMessage.progressItemType;
    }
    if (
      !isQuickCheckSubmission
      && sourceMessage
      && assessment?.suggested_next_step === "continue_to_practice_check"
    ) {
      const nextIndex = (sourceMessage.flowIndex ?? -1) + 1;
      const nextStep = sourceMessage.learningSteps?.[nextIndex];
      if (nextStep?.type === "practice_check") {
        responseMessage.skill = sourceMessage.skill;
        responseMessage.step = nextStep;
        responseMessage.flowAction = "practice";
        responseMessage.flowIndex = nextIndex;
        responseMessage.learningSteps = sourceMessage.learningSteps;
        responseMessage.learningObjective = sourceMessage.learningObjective;
        responseMessage.interactionId = sourceMessage.interactionId;
      }
    }

    addMessage(responseMessage);
  };

  const getNextObjective = async (sourceMessage) => {
    const currentSkillId = sourceMessage.skill?.id
      || sourceMessage.skill?.skill_id
      || sourceMessage.skill?.chapter_id;
    if (!currentSkillId) return null;

    const currentSkill = await getSkill(currentSkillId);
    const currentObjectiveId = idOf(sourceMessage.learningObjective) || sourceMessage.progressObjectiveId;
    const currentSkillWithContext = { ...currentSkill, currentObjective: { id: currentObjectiveId } };
    const currentProgress = await getProgress(currentSkillId);
    const objectiveProgress = currentProgress?.skill?.objectives?.find(
      (objective) => idOf(objective) === currentObjectiveId,
    );
    const missingRequiredItemIds = objectiveProgress?.missing_required_item_ids;
    if (!currentObjectiveId || objectiveProgress?.completed !== true) {
      const objective = currentSkill.objectives?.find(
        (item) => idOf(item) === currentObjectiveId,
      );
      const incompleteItems = Array.isArray(missingRequiredItemIds)
        ? missingRequiredItemIds.map((itemId) => {
          const item = objective?.items?.find(
            (candidate) => candidate.item_id === itemId,
          );
          const type = item?.type || "learning item";
          const actionByType = {
            text: "open and complete the lesson",
            activity: "complete the activity",
            practice: "complete the activity",
            video: "watch the video",
            reflection: "complete the reflection",
          };
          return {
            id: itemId,
            title: item?.title || item?.question || itemId,
            instruction: actionByType[type] || "complete this learning item",
            type,
          };
        })
        : [];
      return {
        objectiveCompleted: false,
        incompleteItems,
        objective,
        objectiveProgress,
      };
    }

    const skills = (await getSkills())
      .sort((first, second) => (first.order ?? 0) - (second.order ?? 0));
    const currentIndex = skills.findIndex((skill) => idOf(skill) === currentSkillId);
    const nextSkills = [];
    for (const skill of skills.slice(currentIndex + 1)) {
      const skillId = idOf(skill);
      if (!skillId) continue;
      try {
        const [detail, progress] = await Promise.all([getSkill(skillId), getProgress(skillId)]);
        nextSkills.push({ ...detail, progress });
      } catch (error) {
        console.warn(`[chatbot-next-objective] unable to load skill "${skillId}"`, error);
      }
    }

    return {
      objectiveCompleted: true,
      ...findNextObjective(currentSkillWithContext, currentProgress, nextSkills),
    };
  };

  const recommendNextObjective = async (sourceMessage, answerWasCorrect, customFeedback = null) => {
    const completedObjId = idOf(sourceMessage.learningObjective) || sourceMessage.progressObjectiveId;
    const recommendationKey = `${sourceMessage.id}:${completedObjId || "objective"}`;
    if (recommendationKeys.current.has(recommendationKey)) return;
    recommendationKeys.current.add(recommendationKey);

    const feedback = typeof customFeedback === "string" && customFeedback.trim()
      ? customFeedback.trim()
      : answerWasCorrect === null
        ? "Your saved progress has been updated."
        : answerWasCorrect
          ? "Correct! Good work checking your understanding."
          : "Not quite. Review the learning guidance below and keep practising.";

    requestInFlight.current = true;
    setLoading(true);
    setSuggestedQuestions([]);

    try {
      const recommendation = await getNextObjective(sourceMessage);
      if (!recommendation?.objectiveCompleted) {
        const objective = recommendation?.objective
          || sourceMessage.learningObjective;
        const guidance = buildIncompleteObjectiveGuidance({
          objective,
          objectiveProgress: recommendation?.objectiveProgress,
          feedback,
        });
        addMessage({
          id: createId(),
          role: "assistant",
          content: guidance.content,
          timestamp: ts(),
          skill: recommendation.skill || sourceMessage.skill,
          learningObjective: objective,
          objectiveProgress: recommendation.objectiveProgress,
          ...(guidance.activity
            ? {
              requiredObjectiveItem: true,
              recommendedActivity: guidance.requiredActivity,
              step: {
                step: 3,
                type: "activity",
                content: guidance.activity.content || guidance.activity.instructions || "",
                activity: guidance.requiredActivity,
              },
              progressItemId: guidance.activity.item_id,
              progressObjectiveId: idOf(objective),
              progressItemType: guidance.activity.type,
              flowAction: "activity",
            }
            : {}),
        });
        setSuggestedQuestions([]);
        return;
      }
      // Show an "Up Next" preview card instead of starting the next objective
      // automatically. The student starts it with "Explore next objective".
      const preview = resolveNextObjectivePreview({
        recommendation,
        completedObjectiveId: completedObjId,
        feedback,
      });
      if (!preview) {
        addMessage({
          id: createId(),
          role: "assistant",
          content: `${feedback} Your saved progress confirms this objective is complete. I couldn't find another incomplete objective to recommend right now.`,
          timestamp: ts(),
        });
        return;
      }
      addMessage({
        id: createId(),
        role: "assistant",
        timestamp: ts(),
        ...preview,
      });
    } catch (error) {
      console.error("[chatbot-next-objective] recommendation failed", error);
      addMessage({
        id: createId(),
        role: "assistant",
        content: `${feedback} I couldn't verify your saved progress or load the next objective right now. You can keep chatting whenever you're ready.`,
        timestamp: ts(),
      });
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  };

  const handleSend = async (
    text,
    style = answerStyle,
    assessmentSource = null,
    assessmentSubmissionType = null,
    { expectedObjective = null, expectedSkill = null, personalPracticeContext = null } = {},
  ) => {
    const question = text?.trim();
    if (!question || requestInFlight.current || isLoading || isSafetyBlocked(safetyStatus)) return null;

    const submission = assessmentSource
      ? null
      : resolveQuickCheckSubmission(messages, question);
    if (submission?.mode === "quick_check" && submission.activeQuickCheck) {
      await handleFlowMessage(question, "practice", submission.activeQuickCheck);
      return null;
    }

    if (!assessmentSource) {
      const activePracticeInvite = findActivePersonalPracticeInviteMessage(messages);
      if (
        activePracticeInvite
        && (isPositiveFollowupConfirmation(question) || isPostponeFollowupResponse(question))
      ) {
        await handleFlowMessage(question, "personal_practice_invite", activePracticeInvite);
        return null;
      }
      const activeFollowupConfirm = findActiveFollowupConfirmMessage(messages);
      if (
        activeFollowupConfirm
        && (isPositiveFollowupConfirmation(question) || isPostponeFollowupResponse(question))
      ) {
        await handleFlowMessage(question, "followup_confirm", activeFollowupConfirm);
        return null;
      }
    }

    requestInFlight.current = true;
    setSuggestedQuestions([]);
    const isQuickCheckSubmission = assessmentSubmissionType === "quick_check";
    if (assessmentSource && isQuickCheckSubmission) {
      setSelectedAnswers((prev) => ({ ...prev, [assessmentSource.id]: question }));
    }
    addUserMessage(question);
    setLoading(true);

    try {
      const historyPayload = messages
        .filter((m) => m && m.id !== 1 && typeof m.content === "string" && m.content.trim() && (m.role === "user" || m.role === "assistant"))
        .map((m) => ({
          role: m.role,
          content: m.content.trim(),
        }));

      const res = await sendMessage(
        question,
        style,
        historyPayload,
        conversationId,
        null,
        personalPracticeContext,
      );
      if (res.safety) {
        if (assessmentSource && isQuickCheckSubmission) {
          setSelectedAnswers((prev) => {
            const next = { ...prev };
            delete next[assessmentSource.id];
            return next;
          });
        }
        addMessage({
          id: createId(),
          role: "assistant",
          content: [res.message, res.urgentGuidance].filter(Boolean).join("\n\n"),
          timestamp: ts(),
          emotion: "concerned",
        });
        if (res.restrictionActive || res.screeningRequired || res.accessRestricted) {
          setSafetyStatus({
            message: res.message,
            access_restricted: res.accessRestricted,
            restriction_active: res.restrictionActive,
            screening_required: res.screeningRequired,
            screening_completed: res.screeningCompleted,
            authorisation_status: res.authorisationStatus,
            restriction_expires_at: res.restrictionExpiresAt,
            counsellor_contacts: res.counsellorContacts,
            urgent_guidance: res.urgentGuidance,
          });
        }
        return null;
      }
      if (expectedObjective) {
        // "Explore next objective": the backend must answer with the objective
        // the student chose; otherwise show that objective's approved content.
        try {
          validateNextObjectiveResponse(res, idOf(expectedObjective));
        } catch (error) {
          console.error("[chatbot-next-objective] guidance generation failed", error);
          setSuggestedQuestions([]);
          addMessage({
            id: createId(),
            role: "assistant",
            timestamp: ts(),
            skill: expectedSkill,
            ...buildObjectiveStartFallbackMessage(expectedObjective),
          });
          return res;
        }
      }
      setSuggestedQuestions(normalizeSuggestedQuestions(res.suggested_questions));
      if (personalPracticeContext?.phase === "reflection_assess") {
        return res;
      }
      const isQuickCheckAssessment = isQuickCheckSubmission
        || res.assessment?.metadata?.submission_type === "quick_check"
        || res.assessment_submission_type === "quick_check";
      const sourceMessage = assessmentSource
        || (isQuickCheckAssessment ? findActiveQuickCheckMessage(messages) : null);
      if (res.assessment || res.active_agent === "assessment_agent") {
        addAssessmentResponse(res, sourceMessage, question, isQuickCheckAssessment);
        if (res.assessment?.verified === true && res.assessment?.objective_completed === true) {
          const recSource = sourceMessage || {
            id: res.interactionId || res.interaction_id || createId(),
            skill: res.skill || res.learning_context?.skill,
            learningObjective: res.learningObjective || res.learning_context?.learning_objective,
          };
          if (recSource.skill && (idOf(recSource.learningObjective) || recSource.progressObjectiveId)) {
            await recommendNextObjective(recSource, true);
          }
        }
      } else {
        addLearningResponse(res);
      }
      return res;
    } catch (err) {
      setSuggestedQuestions([]);
      const isUnauth = err?.response?.status === 401;
      const status = err?.response?.status;
      if (status === 423) {
        if (assessmentSource && isQuickCheckSubmission) {
          setSelectedAnswers((prev) => {
            const next = { ...prev };
            delete next[assessmentSource.id];
            return next;
          });
        }
        const safetyPayload = err?.response?.data || {};
        setSafetyStatus({
          message: safetyPayload.message,
          error: safetyPayload.error,
          access_restricted: Boolean(safetyPayload.access_restricted),
          restriction_active: Boolean(safetyPayload.restriction_active),
          screening_required: Boolean(safetyPayload.screening_required),
          screening_completed: Boolean(safetyPayload.screening_completed),
          authorisation_status: safetyPayload.authorisation_status || "none",
          restriction_expires_at: safetyPayload.restriction_expires_at,
          counsellor_contacts: safetyPayload.counsellor_contacts,
          urgent_guidance: safetyPayload.urgent_guidance,
        });
        return null;
      }
      if (assessmentSource && isQuickCheckSubmission) {
        setSelectedAnswers((prev) => {
          const next = { ...prev };
          delete next[assessmentSource.id];
          return next;
        });
      }
      addMessage({
        id:        createId(),
        role:      "assistant",
        content:   isUnauth
          ? "Your session has expired. Please log in again."
          : "I'm here to listen. It seems there was a connection issue. Please try again.",
        timestamp: ts(),
        emotion:   "calm",
      });
      return null;
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  };

  const handleFlowMessage = async (text, action, sourceMessage, options = {}) => {
    if (
      !sourceMessage
      || sourceMessage.flowHandled
      || handledFlowMessageIdsRef.current.has(sourceMessage.id)
      || requestInFlight.current
      || isLoading
    ) return;

    if (action === "practice") {
      await handleSend(text, answerStyle, sourceMessage, "quick_check");
      return;
    }

    if (action === "objective") {
      const nextObjective = sourceMessage.nextObjective;
      const nextObjectiveId = idOf(nextObjective);
      const prompt = buildObjectiveStartPrompt(nextObjective);
      if (!nextObjectiveId || !prompt) return;
      // handleSend sets requestInFlight synchronously, so a second click is
      // ignored while this request runs; the card is closed once it succeeds
      // and stays clickable if the request fails so the student can retry.
      const res = await handleSend(prompt, answerStyle, null, null, {
        expectedObjective: nextObjective,
        expectedSkill: sourceMessage.skill,
      });
      if (res) {
        messages
          .filter((m) => m.flowAction === "objective" && !m.flowHandled && idOf(m.nextObjective) === nextObjectiveId)
          .forEach((m) => markMessageHandled(m.id));
        markMessageHandled(sourceMessage.id);
      }
      return;
    }

    const activityMode = sourceMessage.step?.activity?.interaction_type
      || (sourceMessage.step?.activity?.type === "reflection" ? "reflective" : "practical");
    const hasActivityResponse = typeof options.activityResponse === "string"
      && Boolean(options.activityResponse.trim());
    const sourceActivityId = Boolean(
      sourceMessage.recommendedActivity?.id
      || sourceMessage.recommendedActivity?.item_id
      || sourceMessage.recommendedActivity?.progress_item_id
      || sourceMessage.recommended_activity?.id
      || sourceMessage.recommended_activity?.item_id
      || sourceMessage.step?.activity?.id
      || sourceMessage.step?.activity?.item_id
    );
    const isActivitySubmission = action === "activity"
      && options.activitySubmission === true
      && sourceActivityId
      && (
        (activityMode === "practical" && options.activityConfirmation === true)
        || (activityMode === "reflective" && hasActivityResponse)
        || (activityMode === "combined" && hasActivityResponse && options.activityConfirmation === true)
      );
    const isConversationalReflection = action === "activity"
      && !sourceActivityId
      && hasActivityResponse;
    if (isConversationalReflection) {
      await handleSend(`Reflection: ${options.activityResponse.trim()}`, answerStyle, sourceMessage, "reflection");
      return;
    }
    const activityReflectionResponses = Array.isArray(options.activityReflectionResponses)
      ? options.activityReflectionResponses.filter(
        (response) => typeof response === "string" && response.trim(),
      )
      : [];
    const modalReflectionText = (
      typeof options.activityReflectionText === "string"
      && options.activityReflectionText.trim()
    )
      ? options.activityReflectionText.trim()
      : activityReflectionResponses.join("\n")
        || (
          !options.selectedOption
          && ["reflective", "combined"].includes(activityMode)
          && hasActivityResponse
            ? options.activityResponse.trim()
            : ""
        );
    const sourceActivity = sourceMessage.recommendedActivity
      || sourceMessage.recommended_activity
      || sourceMessage.step?.activity
      || {};
    const isActualReflectionItem = (
      String(sourceActivity.type || sourceMessage.progressItemType || "").trim().toLowerCase() === "reflection"
      && String(sourceActivity.category || "").trim().toLowerCase() !== "grounding_practice"
    );
    const assessModalReflection = isActivitySubmission && isActualReflectionItem && Boolean(modalReflectionText);
    let reflectionAssessmentSubmitted = false;
    let reflectionAssessmentInteractionId = null;
    if (assessModalReflection) {
      if (activityCompletionInFlight.current.has(sourceMessage.id)) return false;
      activityCompletionInFlight.current.add(sourceMessage.id);
      const sourceActivity = sourceMessage.recommendedActivity
        || sourceMessage.recommended_activity
        || {};
      const reflectionItemId = sourceMessage.progressItemId
        || sourceActivity.progress_item_id
        || sourceActivity.id;
      const reflectionSkillId = sourceMessage.skill?.id
        || sourceMessage.skill?.skill_id
        || sourceMessage.skill?.chapter_id;
      const reflectionObjectiveId = sourceMessage.progressObjectiveId
        || sourceActivity.progress_objective_id
        || idOf(sourceMessage.learningObjective);
      let verifiedReflection = pendingReflectionCompletions.current.get(sourceMessage.id);
      if (
        verifiedReflection
        && verifiedReflection.reflectionText !== modalReflectionText
      ) {
        setActivityModalError(
          "This reflection was already verified. Resubmit the same response to retry saving progress.",
        );
        activityCompletionInFlight.current.delete(sourceMessage.id);
        return false;
      }

      if (!verifiedReflection) {
        verifiedReflection = findVerifiedReflectionAssessment(messages, {
          reflectionText: modalReflectionText,
          itemId: reflectionItemId,
          skillId: reflectionSkillId,
          objectiveId: reflectionObjectiveId,
        });
      }

      let reflectionResult = null;
      if (!verifiedReflection) {
        reflectionResult = await handleSend(
          `Reflection: ${modalReflectionText}`,
          answerStyle,
          null,
          "reflection",
          {
            personalPracticeContext: {
              phase: "reflection_assess",
              skill_id: reflectionSkillId,
              objective_id: reflectionObjectiveId,
              item_id: reflectionItemId,
              practice_title: sourceActivity.title || "",
              practice_prompt: sourceActivity.content || sourceActivity.question || sourceActivity.instructions || "",
            },
          },
        );
        const assessment = reflectionResult?.assessment;
        const interactionId = reflectionResult?.interactionId
          || reflectionResult?.interaction_id;
        if (
          assessment?.verified === true
          && assessment.objective_completed === false
          && assessment.objective_completion_eligible === false
          && typeof interactionId === "string"
          && interactionId
        ) {
          verifiedReflection = {
            reflectionText: modalReflectionText,
            interactionId,
            assessment,
          };
        }
      }
      if (
        !verifiedReflection
      ) {
        setActivityModalError(
          reflectionResult?.assessment?.feedback
            || "The reflection could not be assessed yet. Please try again.",
        );
        activityCompletionInFlight.current.delete(sourceMessage.id);
        return false;
      }
      pendingReflectionCompletions.current.set(sourceMessage.id, verifiedReflection);
      reflectionAssessmentInteractionId = verifiedReflection.interactionId;
      reflectionAssessmentSubmitted = true;
    }
    if (isActivitySubmission) {
      if (!reflectionAssessmentSubmitted) {
        if (activityCompletionInFlight.current.has(sourceMessage.id)) return;
        activityCompletionInFlight.current.add(sourceMessage.id);
      }
      setLoading(true);
    } else {
      const hasRecommendedActivity = Boolean(
        sourceMessage.recommendedActivity?.id || sourceMessage.recommended_activity?.id
      );
      if (action === "activity" && hasRecommendedActivity) {
        addMessage({
          id: createId(),
          role: "assistant",
          content: "Please complete the activity response before continuing.",
          timestamp: ts(),
        });
        return;
      }
      handledFlowMessageIdsRef.current.add(sourceMessage.id);
      markMessageHandled(sourceMessage.id);
      setSelectedAnswers((prev) => ({ ...prev, [sourceMessage.id]: text }));
    }
    setSuggestedQuestions([]);
    if (!isActivitySubmission) addUserMessage(text);

    const skillId = sourceMessage.skill?.id || sourceMessage.skill?.skill_id || sourceMessage.skill?.chapter_id;
    const recommendedActivity = sourceMessage.recommendedActivity
      || sourceMessage.recommended_activity
      || {};
    const itemId = sourceMessage.progressItemId
      || recommendedActivity.progress_item_id;
    const rawItemType = sourceMessage.progressItemType
      || recommendedActivity.progress_item_type;
    const itemType = { practice: "activity", assessment: "quiz" }[rawItemType] || rawItemType;
    const completionObjectiveId = sourceMessage.progressObjectiveId
      || recommendedActivity.progress_objective_id
      || recommendedActivity.objective_id
      || idOf(sourceMessage.learningObjective);

    const flowSteps = sourceMessage.learningSteps || [];
    const nextIndex = (sourceMessage.flowIndex ?? -1) + 1;
    const nextStep = flowSteps[nextIndex];

    if (action === "personal_practice_invite") {
      if (conversationId) {
        try { sessionStorage.removeItem(`empathy_chat_flow_${conversationId}`); } catch {}
      }

      if (!isPositiveFollowupConfirmation(text)) {
        return true;
      }

      const personalPractice = sourceMessage.recommendedActivity
        || sourceMessage.recommended_activity
        || sourceMessage.step?.activity
        || null;
      if (!personalPractice) {
        return true;
      }

      const objTitle = sourceMessage.learningObjective?.objective_title
        || sourceMessage.learningObjective?.title
        || "Lesson Content";
      const preview = buildPersonalPracticePreview({
        personalPractice,
        objTitle,
        completedItemIds: completedItemIdsRef.current,
      });
      if (!preview) {
        return true;
      }

      if (preview.practiceId) {
        recommendedItemIdsRef.current.add(preview.practiceId);
      }

      if (conversationId) {
        try {
          sessionStorage.setItem(`empathy_chat_flow_${conversationId}`, JSON.stringify({
            flowAction: "activity",
            flowIndex: sourceMessage.flowIndex ?? nextIndex,
            step: preview.step,
            content: preview.content,
            skill: sourceMessage.skill,
            learningObjective: sourceMessage.learningObjective,
            recommendedActivity: personalPractice,
            followupActivity: sourceMessage.followupActivity ?? null,
            personalPracticeCompleted: preview.isPracticeReattempt,
            isPracticeReattempt: preview.isPracticeReattempt,
          }));
        } catch {}
      }

      addMessage({
        id: createId(),
        role: "assistant",
        content: preview.content,
        timestamp: ts(),
        skill: sourceMessage.skill,
        step: preview.step,
        flowAction: "activity",
        flowIndex: sourceMessage.flowIndex ?? nextIndex,
        learningSteps: flowSteps,
        recommendedActivity: personalPractice,
        followupActivity: sourceMessage.followupActivity ?? null,
        personalPracticeCompleted: preview.isPracticeReattempt,
        isPracticeReattempt: preview.isPracticeReattempt,
        learningObjective: sourceMessage.learningObjective,
        interactionId: sourceMessage.interactionId,
        progressItemId: personalPractice.progress_item_id || personalPractice.id,
        progressObjectiveId: personalPractice.progress_objective_id || completionObjectiveId,
        progressItemType: personalPractice.progress_item_type || personalPractice.type,
      });
      return true;
    }

    if (action === "followup_confirm") {
      const choiceResult = resolveFollowupChoice({
        sourceMessage,
        choiceText: text,
        completedItemIds: completedItemIdsRef.current,
        recommendedItemIds: recommendedItemIdsRef.current,
      });
      if (choiceResult.kind === "followup_activity") {
        const followup = choiceResult.activity;
        const followupId = String(followup.progress_item_id || followup.id || followup.item_id || "");
        if (followupId) recommendedItemIdsRef.current.add(followupId);
        if (conversationId) {
          try {
            sessionStorage.removeItem(`empathy_deferred_activity_${conversationId}`);
            sessionStorage.setItem(`empathy_chat_flow_${conversationId}`, JSON.stringify({
              flowAction: choiceResult.flowAction,
              flowIndex: nextIndex,
              step: choiceResult.step,
              content: choiceResult.content,
              recommendedActivity: followup,
              followupActivity: null,
              personalPracticeCompleted: true,
            }));
          } catch {}
        }
        const step4Message = {
          id: createId(),
          role: "assistant",
          content: choiceResult.content,
          timestamp: ts(),
          skill: sourceMessage.skill,
          step: choiceResult.step,
          flowAction: choiceResult.flowAction,
          flowIndex: nextIndex,
          learningSteps: flowSteps,
          recommendedActivity: followup,
          followupActivity: null,
          personalPracticeCompleted: true,
          learningObjective: sourceMessage.learningObjective,
          interactionId: sourceMessage.interactionId,
          progressItemId: followup.progress_item_id || followup.id || null,
          progressObjectiveId: followup.progress_objective_id || followup.objective_id || completionObjectiveId || null,
          progressItemType: followup.progress_item_type || followup.type || "activity",
        };
        addMessage(step4Message);
        await openActivityModal(step4Message);
        return true;
      }
      if (choiceResult.kind === "deferred") {
        if (conversationId) {
          try {
            sessionStorage.removeItem(`empathy_chat_flow_${conversationId}`);
            if (choiceResult.activity) {
              sessionStorage.setItem(`empathy_deferred_activity_${conversationId}`, JSON.stringify({
                activity: choiceResult.activity,
                objectiveId: completionObjectiveId || choiceResult.activity?.objective_id || null,
                deferredAt: Date.now(),
              }));
            }
          } catch {}
        }
        addMessage({
          id: createId(),
          role: "assistant",
          content: choiceResult.content,
          timestamp: ts(),
        });
        return true;
      }
      if (conversationId) {
        try { sessionStorage.removeItem(`empathy_chat_flow_${conversationId}`); } catch {}
      }
      addMessage({
        id: createId(),
        role: "assistant",
        content: choiceResult.content,
        timestamp: ts(),
      });
      return true;
    }

    if (text === "No" && ["learn", "understanding"].includes(action)) {
      addMessage({
        id: createId(),
        role: "assistant",
        content: "That's okay. What part would you like me to explain differently? We'll stay here until it makes sense.",
        timestamp: ts(),
        skill: sourceMessage.skill,
        flowAction: action,
        flowIndex: sourceMessage.flowIndex,
        learningSteps: sourceMessage.learningSteps,
        learningObjective: sourceMessage.learningObjective,
      });
      return;
    }

    if (text === "No") {
      addMessage({
        id: createId(),
        role: "assistant",
        content: "That's okay. We can continue chatting whenever you're ready.",
        timestamp: ts(),
      });
      return;
    }

    let lastCompletionResponse = null;
    let lastPostTransitionKind = null;
    let pendingRelatedObjectiveItem = null;
    let resolvedPostActivitySkill = Array.isArray(sourceMessage.skill?.objectives) ? sourceMessage.skill : null;
    if (
      action === "complete"
      || isActivitySubmission
    ) {
      if (!skillId || !itemId || !itemType) {
        console.error("[chatbot-progress] missing completion metadata", {
          action,
          skillId,
          recommendedActivity,
          progress_item_id: itemId,
          progress_item_type: itemType,
          source: "chatbot",
        });
        addMessage({
          id: createId(),
          role: "assistant",
          content: "I could not identify the recommended curriculum item to save your progress.",
          timestamp: ts(),
        });
        if (isActivitySubmission) {
          setActivityModalError("I could not identify the recommended curriculum item to save your progress.");
          activityCompletionInFlight.current.delete(sourceMessage.id);
          setLoading(false);
        }
        return false;
      }
      try {
        const completionPayload = {
          skill_id: String(skillId).trim(),
          item_id: String(itemId).trim(),
          item_type: itemType ? String(itemType).trim().toLowerCase() : undefined,
          source: "chatbot",
        };
        console.info("[chatbot-progress] completing recommended item", {
          action,
          skillId,
          recommendedActivity,
          progress_item_id: itemId,
          progress_item_type: itemType,
          source: completionPayload.source,
        });
        const reflectionPayload = {};
        if (reflectionAssessmentSubmitted) {
          reflectionPayload.reflection_text = modalReflectionText;
          reflectionPayload.assessment_interaction_id = reflectionAssessmentInteractionId;
        } else if (typeof options.activityReflectionText === "string" && options.activityReflectionText.trim()) {
          reflectionPayload.reflection_text = options.activityReflectionText.trim();
        } else if (
          !options.selectedOption
          && typeof options.activityResponse === "string"
          && options.activityResponse.trim()
          && (activityMode === "reflective" || activityMode === "combined")
        ) {
          reflectionPayload.reflection_text = options.activityResponse.trim();
        }
        if (
          !reflectionAssessmentSubmitted
          && Array.isArray(options.activityReflectionResponses)
          && options.activityReflectionResponses.length > 0
        ) {
          reflectionPayload.reflection_responses = options.activityReflectionResponses;
        }
        const isReattemptSubmission = Boolean(
          options.isReflectionReattempt
          || options.isPracticeReattempt
          || sourceMessage.isPracticeReattempt
        );
        if (isReattemptSubmission) {
          reflectionPayload.reattempt = true;
        }
        const hasReflectionPayload = Object.keys(reflectionPayload).length > 0;

        const completionResponse = await completeItem(
          skillId,
          itemId,
          itemType,
          "chatbot",
          undefined,
          hasReflectionPayload ? reflectionPayload : undefined,
          {
            objectiveId: completionObjectiveId,
            completionItem: sourceMessage.step?.activity || recommendedActivity,
            completionEvidencePayload: options.activityDetails
              || options.completionEvidencePayload,
            ...(isReattemptSubmission ? { reattempt: true } : {}),
          },
        );
        lastCompletionResponse = completionResponse;
        console.info("[chatbot-progress] completion response", completionResponse);
        if (itemId && !(completionResponse?.reattempt === true && completionResponse?.completed !== true)) {
          completedItemIdsRef.current.add(String(itemId));
        }
        if (completionResponse?.safety === true) {
          if (isActivitySubmission) {
            activityCompletionInFlight.current.delete(sourceMessage.id);
            setLoading(false);
            setActiveActivityMessage(null);
          }
          addMessage({
            id: createId(),
            role: "assistant",
            content: [completionResponse.message, completionResponse.urgent_guidance].filter(Boolean).join("\n\n")
              || "Your safety is important. Please reach out for support.",
            timestamp: ts(),
            emotion: "concerned",
          });
          if (
            completionResponse.restriction_active
            || completionResponse.screening_required
            || completionResponse.access_restricted
          ) {
            setSafetyStatus({
              message: completionResponse.message,
              access_restricted: Boolean(completionResponse.access_restricted),
              restriction_active: Boolean(completionResponse.restriction_active),
              screening_required: Boolean(completionResponse.screening_required),
              screening_completed: Boolean(completionResponse.screening_completed),
              authorisation_status: completionResponse.authorisation_status || "none",
              restriction_expires_at: completionResponse.restriction_expires_at || null,
              counsellor_contacts: completionResponse.counsellor_contacts || [],
              urgent_guidance: completionResponse.urgent_guidance || null,
            });
          }
          return false;
        }
        if (isActivitySubmission) {
          markMessageHandled(sourceMessage.id);
          setSelectedAnswers((prev) => ({ ...prev, [sourceMessage.id]: text }));
          if (!reflectionAssessmentSubmitted) {
            addUserMessage(
              options.selectedOption
                ? text
                : (isActualReflectionItem && hasActivityResponse)
                  ? `Reflection: ${options.activityResponse.trim()}`
                  : text,
            );
          }
          activityCompletionInFlight.current.delete(sourceMessage.id);
          setLoading(false);
        }
        if (reflectionAssessmentSubmitted) {
          pendingReflectionCompletions.current.delete(sourceMessage.id);
        }
        const postTransition = (action === "activity" || action === "complete" || isActivitySubmission)
          ? resolvePostActivityTransition({
              sourceMessage,
              nextStep,
              completedItemIds: completedItemIdsRef.current,
              recommendedItemIds: recommendedItemIdsRef.current,
            })
          : null;
        lastPostTransitionKind = postTransition?.kind || null;
        if (
          !completionResponse.objective_completed
          && !sourceMessage.requiredObjectiveItem
          && !nextStep
          && postTransition?.kind !== "followup_activity"
          && postTransition?.kind !== "followup_prompt"
        ) {
          const missingItems = completionResponse.missing_completion_items || [];
          const hasMissingActivityOrVideo = missingItems.some(
            (item) => ["activity", "practice", "video"].includes(String(item?.type || "").toLowerCase()),
          );
          if ((hasMissingActivityOrVideo || isPersonalPractice(sourceActivity)) && !resolvedPostActivitySkill && skillId) {
            try {
              resolvedPostActivitySkill = await getSkill(skillId);
            } catch (err) {
              console.warn("[chatbot-post-activity] could not load skill detail", err);
            }
          }
          pendingRelatedObjectiveItem = findMissingObjectiveActivityOrVideo({
            missingCompletionItems: missingItems,
            skillDetail: resolvedPostActivitySkill,
            sourceMessage,
            skillId,
            objectiveId: completionObjectiveId,
            completedItemIds: completedItemIdsRef.current,
          });
          if (!pendingRelatedObjectiveItem) {
            const missingActivity = missingItems.find(
              (item) => ["activity", "practice"].includes(item.type),
            );
            const missingLessonOrVideo = missingItems.find(
              (item) => ["text", "video", "reflection"].includes(item.type),
            );
            const missingQuiz = missingItems.find(
              (item) => item.type === "quiz",
            );
            const missingConditions = completionResponse.missing_completion_conditions || [];
            const objectiveTitle = titleOf(sourceMessage.learningObjective)
              || "This learning objective";
            const remaining = missingActivity
              ? ` Please complete the activity${missingActivity?.title ? ` "${missingActivity.title}"` : ""}.`
              : missingLessonOrVideo
                ? ` Please complete the remaining ${missingLessonOrVideo.type === "text" ? "lesson" : missingLessonOrVideo.type}${missingLessonOrVideo?.title ? ` "${missingLessonOrVideo.title}"` : ""} on the Content page to finish this objective.`
                : missingQuiz || missingConditions.includes("quiz")
                  ? ` Please pass the required quiz${missingQuiz?.title ? ` "${missingQuiz.title}"` : ""} to finish this objective.`
                  : " Saved progress still shows this objective as incomplete. Continue with its remaining learning items.";
            addMessage({
              id: createId(),
              role: "assistant",
              content: `"${objectiveTitle}" is not complete yet.${remaining}`,
              timestamp: ts(),
              progressNotice: {
                variant: "incomplete_objective",
                eyebrow: "Objective Progress",
                title: objectiveTitle,
                detail: remaining.trim(),
              },
            });
          }
        }
      } catch (error) {
        if (isActivitySubmission) {
          activityCompletionInFlight.current.delete(sourceMessage.id);
          setLoading(false);
        }
        if (error?.status === 423) {
          const safetyPayload = error?.data || {};
          setSafetyStatus({
            message: safetyPayload.message,
            error: safetyPayload.error,
            access_restricted: Boolean(safetyPayload.access_restricted),
            restriction_active: Boolean(safetyPayload.restriction_active),
            screening_required: Boolean(safetyPayload.screening_required),
            screening_completed: Boolean(safetyPayload.screening_completed),
            authorisation_status: safetyPayload.authorisation_status || "none",
            restriction_expires_at: safetyPayload.restriction_expires_at || null,
            counsellor_contacts: safetyPayload.counsellor_contacts || [],
            urgent_guidance: safetyPayload.urgent_guidance || null,
          });
          return false;
        }
        if (isActivitySubmission) {
          setActivityModalError(error.message || "I could not save your learning progress yet.");
        }
        console.error("[chatbot-progress] completion failed", {
          action,
          skillId,
          recommendedActivity,
          progress_item_id: itemId,
          progress_item_type: itemType,
          source: "chatbot",
          status: error?.status,
          response: error?.data,
          message: error?.message,
        });
        if (!isActivitySubmission) {
          addMessage({
            id: createId(),
            role: "assistant",
            content: error.message || "I could not save your learning progress yet.",
            timestamp: ts(),
          });
        }
        return false;
      }
    }

    let geminiPracticeFeedbackShown = false;
    if (isActivitySubmission && isPersonalPractice(sourceActivity)) {
      const submittedPracticeResponse = modalReflectionText
        || (typeof options.activityResponse === "string" ? options.activityResponse.trim() : "")
        || (typeof options.selectedOption === "string" ? options.selectedOption.trim() : "");
      if (submittedPracticeResponse) {
        const historyPayload = messages
          .filter((m) => m && m.id !== 1 && typeof m.content === "string" && m.content.trim() && (m.role === "user" || m.role === "assistant"))
          .map((m) => ({
            role: m.role,
            content: m.content.trim(),
          }));
        setLoading(true);
        try {
          const feedbackRes = await sendMessage(
            submittedPracticeResponse,
            answerStyle,
            historyPayload,
            conversationId,
            null,
            {
              phase: "feedback",
              skill: sourceMessage.skill,
              learning_objective: sourceMessage.learningObjective,
              practice_title: sourceActivity.title || "",
              practice_prompt: sourceActivity.content || sourceActivity.question || sourceActivity.instructions || "",
              student_response: submittedPracticeResponse,
            },
          );
          const feedbackText = feedbackRes?.message || feedbackRes?.response || feedbackRes?.educational_response;
          if (feedbackText) {
            addMessage({
              id: createId(),
              role: "assistant",
              content: feedbackText,
              timestamp: ts(),
              emotion: feedbackRes.emotion ?? "calm",
              skill: sourceMessage.skill,
              learningObjective: sourceMessage.learningObjective,
            });
            geminiPracticeFeedbackShown = true;
          }
        } catch (err) {
          addMessage({
            id: createId(),
            role: "assistant",
            content: err?.response?.data?.error || "Your response was saved, but I couldn't connect to Gemini for feedback right now.",
            timestamp: ts(),
            emotion: "calm",
          });
          geminiPracticeFeedbackShown = true;
        } finally {
          setLoading(false);
        }
      }
    }

    if (sourceMessage.requiredObjectiveItem) {
      await recommendNextObjective(sourceMessage, null);
      return true;
    }

    if (
      lastCompletionResponse?.objective_completed === true
      && lastPostTransitionKind !== "followup_activity"
      && lastPostTransitionKind !== "followup_prompt"
    ) {
      if (conversationId) {
        try { sessionStorage.removeItem(`empathy_chat_flow_${conversationId}`); } catch {}
      }
      await recommendNextObjective(sourceMessage, null);
      return true;
    }

    if (action === "activity" || action === "complete" || isActivitySubmission) {
      if (pendingRelatedObjectiveItem) {
        const relatedId = String(
          pendingRelatedObjectiveItem.progress_item_id
          || pendingRelatedObjectiveItem.id
          || pendingRelatedObjectiveItem.item_id
          || "",
        );
        if (relatedId) recommendedItemIdsRef.current.add(relatedId);
        const objectiveTitle = titleOf(sourceMessage.learningObjective) || "this objective";
        const isVideoItem = String(pendingRelatedObjectiveItem.type || "").toLowerCase() === "video";
        const suggestionContent = isVideoItem
          ? `To continue "${objectiveTitle}", watch the related video "${pendingRelatedObjectiveItem.title}".`
          : `To continue "${objectiveTitle}", try the related activity "${pendingRelatedObjectiveItem.title}".`;
        const suggestionStep = {
          step: 4,
          type: "activity",
          content: pendingRelatedObjectiveItem.content
            || pendingRelatedObjectiveItem.instructions
            || pendingRelatedObjectiveItem.description
            || "",
          activity: pendingRelatedObjectiveItem,
        };
        const resolvedSkill = resolvedPostActivitySkill
          ? { ...sourceMessage.skill, ...resolvedPostActivitySkill }
          : sourceMessage.skill;
        if (conversationId) {
          try {
            sessionStorage.setItem(`empathy_chat_flow_${conversationId}`, JSON.stringify({
              flowAction: "activity",
              flowIndex: nextIndex,
              step: suggestionStep,
              content: suggestionContent,
              recommendedActivity: pendingRelatedObjectiveItem,
              followupActivity: null,
              personalPracticeCompleted: isPersonalPractice(sourceActivity),
            }));
          } catch {}
        }
        addMessage({
          id: createId(),
          role: "assistant",
          content: suggestionContent,
          timestamp: ts(),
          skill: resolvedSkill,
          step: suggestionStep,
          flowAction: "activity",
          flowIndex: nextIndex,
          learningSteps: flowSteps,
          recommendedActivity: pendingRelatedObjectiveItem,
          followupActivity: null,
          personalPracticeCompleted: isPersonalPractice(sourceActivity),
          learningObjective: sourceMessage.learningObjective,
          interactionId: sourceMessage.interactionId,
          progressItemId: pendingRelatedObjectiveItem.progress_item_id || pendingRelatedObjectiveItem.id || null,
          progressObjectiveId: pendingRelatedObjectiveItem.progress_objective_id || pendingRelatedObjectiveItem.objective_id || completionObjectiveId || null,
          progressItemType: pendingRelatedObjectiveItem.progress_item_type || pendingRelatedObjectiveItem.type || "activity",
        });
        return true;
      }
      const transition = resolvePostActivityTransition({
        sourceMessage,
        nextStep,
        completedItemIds: completedItemIdsRef.current,
        recommendedItemIds: recommendedItemIdsRef.current,
      });
      if (transition.kind === "followup_prompt") {
        const followup = transition.activity;
        const promptContent = reflectionAssessmentSubmitted
          ? transition.content
          : `Thank you for completing "${sourceActivity?.title || "your personal practice"}". ${transition.content}`;
        if (conversationId) {
          try {
            sessionStorage.setItem(`empathy_chat_flow_${conversationId}`, JSON.stringify({
              flowAction: transition.flowAction,
              flowIndex: nextIndex,
              step: null,
              content: promptContent,
              recommendedActivity: null,
              followupActivity: followup,
              personalPracticeCompleted: true,
            }));
          } catch {}
        }
        addMessage({
          id: createId(),
          role: "assistant",
          content: promptContent,
          timestamp: ts(),
          skill: sourceMessage.skill,
          flowAction: transition.flowAction,
          flowIndex: nextIndex,
          learningSteps: flowSteps,
          recommendedActivity: null,
          followupActivity: followup,
          personalPracticeCompleted: true,
          learningObjective: sourceMessage.learningObjective,
          interactionId: sourceMessage.interactionId,
        });
        return true;
      }
      if (transition.kind === "followup_activity") {
        const followup = transition.activity;
        const followupId = String(followup.progress_item_id || followup.id || followup.item_id || "");
        if (followupId) recommendedItemIdsRef.current.add(followupId);
        if (conversationId) {
          try {
            sessionStorage.setItem(`empathy_chat_flow_${conversationId}`, JSON.stringify({
              flowAction: transition.flowAction,
              flowIndex: nextIndex,
              step: transition.step,
              content: transition.content,
              recommendedActivity: followup,
              followupActivity: null,
              personalPracticeCompleted: true,
            }));
          } catch {}
        }
        addMessage({
          id: createId(),
          role: "assistant",
          content: transition.content,
          timestamp: ts(),
          skill: sourceMessage.skill,
          step: transition.step,
          flowAction: transition.flowAction,
          flowIndex: nextIndex,
          learningSteps: flowSteps,
          recommendedActivity: followup,
          followupActivity: null,
          personalPracticeCompleted: true,
          learningObjective: sourceMessage.learningObjective,
          interactionId: sourceMessage.interactionId,
          progressItemId: followup.progress_item_id || followup.id || null,
          progressObjectiveId: followup.progress_objective_id || followup.objective_id || completionObjectiveId || null,
          progressItemType: followup.progress_item_type || followup.type || "activity",
        });
        return true;
      }
      if (transition.kind === "next_step") {
        addMessage({
          id: createId(),
          role: "assistant",
          content: transition.content,
          timestamp: ts(),
          skill: sourceMessage.skill,
          step: transition.step,
          flowAction: transition.flowAction,
          flowIndex: nextIndex,
          learningSteps: flowSteps,
          recommendedActivity: sourceMessage.recommendedActivity,
          learningObjective: sourceMessage.learningObjective,
          interactionId: sourceMessage.interactionId,
          progressItemId: sourceMessage.progressItemId,
          progressObjectiveId: sourceMessage.progressObjectiveId,
          progressItemType: sourceMessage.progressItemType,
        });
        return true;
      }
      if (conversationId) {
        try { sessionStorage.removeItem(`empathy_chat_flow_${conversationId}`); } catch {}
      }
      if (!reflectionAssessmentSubmitted && !geminiPracticeFeedbackShown) {
        addMessage({
          id: createId(),
          role: "assistant",
          content: transition.content,
          timestamp: ts(),
          progressNotice: {
            variant: "step_complete",
            eyebrow: "Step Completed",
            detail: transition.content,
          },
        });
      }
      return true;
    }

    if (action === "learn") {
      let skillDetail = null;
      if (skillId) {
        try {
          skillDetail = await getSkill(skillId);
        } catch (err) {
          console.warn("[chatbot-content-preview] could not load skill detail", err);
        }
      }
      const resolved = resolveCanonicalLearningContent({
        skillDetail,
        skill: sourceMessage.skill,
        learningObjective: sourceMessage.learningObjective,
        skillId,
        objectiveId: completionObjectiveId,
        fallbackContent: sourceMessage.learningContent || [],
      });
      const unreadItems = getUnreadLearningContentItems(resolved.items, completedItemIdsRef.current);
      const contentAlreadyRead = resolved.items.length > 0 && unreadItems.length === 0;
      const resolvedSkill = skillDetail
        ? {
            ...sourceMessage.skill,
            ...skillDetail,
            id: resolved.skillId || skillId,
            title: resolved.skillTitle || sourceMessage.skill?.title,
          }
        : sourceMessage.skill;
      const resolvedObjective = {
        ...sourceMessage.learningObjective,
        id: resolved.objectiveId || completionObjectiveId,
        objective_id: resolved.objectiveId || completionObjectiveId,
        title: resolved.objectiveTitle || sourceMessage.learningObjective?.title,
        objective_title: resolved.objectiveTitle || sourceMessage.learningObjective?.objective_title,
      };
      if (conversationId) {
        try {
          sessionStorage.setItem(`empathy_chat_flow_${conversationId}`, JSON.stringify({
            flowAction: "content_preview",
            content: "Here is the lesson content for this skill and objective.",
            skill: resolvedSkill,
            learningObjective: resolvedObjective,
            learningContent: resolved.items,
            contentAlreadyRead,
            recommendedActivity: sourceMessage.recommendedActivity ?? null,
            followupActivity: sourceMessage.followupActivity ?? null,
            personalPracticeCompleted: Boolean(sourceMessage.personalPracticeCompleted),
          }));
        } catch {}
      }
      addMessage({
        id: createId(),
        role: "assistant",
        content: "Here is the lesson content for this skill and objective.",
        timestamp: ts(),
        skill: resolvedSkill,
        learningObjective: resolvedObjective,
        learningContent: resolved.items,
        contentAlreadyRead,
        flowAction: "content_preview",
        learningSteps: flowSteps,
        recommendedActivity: sourceMessage.recommendedActivity,
        followupActivity: sourceMessage.followupActivity,
        personalPracticeCompleted: sourceMessage.personalPracticeCompleted,
        interactionId: sourceMessage.interactionId,
        progressItemId: sourceMessage.progressItemId,
        progressObjectiveId: resolved.objectiveId || sourceMessage.progressObjectiveId,
        progressItemType: sourceMessage.progressItemType,
      });
      return true;
    }

    if (action === "content_preview") {
      const items = Array.isArray(sourceMessage.learningContent) ? sourceMessage.learningContent : [];
      const unreadItems = getUnreadLearningContentItems(items, completedItemIdsRef.current);
      const objTitle = sourceMessage.learningObjective?.objective_title
        || sourceMessage.learningObjective?.title
        || "Lesson Content";

      if (unreadItems.length > 0 && skillId) {
        setLoading(true);
        try {
          for (const item of unreadItems) {
            await completeItem(
              skillId,
              item.item_id,
              item.type || "text",
              "chatbot",
              undefined,
              undefined,
              {
                objectiveId: item.objective_id || completionObjectiveId,
                completionItem: {
                  ...item,
                  type: item.type || "text",
                  completion_policy: item.completion_policy || "content_read",
                  completion_evidence_version: item.completion_evidence_version || 1,
                },
              },
            );
            completedItemIdsRef.current.add(item.item_id);
          }

          const [updatedProgress, overallProgress] = await Promise.all([
            getProgress(skillId).catch(() => null),
            getOverallProgress().catch(() => null),
          ]);
          if (overallProgress) {
            for (const cid of extractCompletedItemIds(overallProgress)) {
              completedItemIdsRef.current.add(cid);
            }
          }
          for (const cid of updatedProgress?.completed_item_ids || []) {
            if (cid) completedItemIdsRef.current.add(String(cid));
          }
        } catch (err) {
          addMessage({
            id: createId(),
            role: "assistant",
            content: err?.message || "Could not save your reading progress right now. Please try again.",
            timestamp: ts(),
          });
          return false;
        } finally {
          setLoading(false);
        }
      }

      if (conversationId) {
        try { sessionStorage.removeItem(`empathy_chat_flow_${conversationId}`); } catch {}
      }

      let skillDetail = Array.isArray(sourceMessage.skill?.objectives) ? sourceMessage.skill : null;
      if (!skillDetail && skillId) {
        try {
          skillDetail = await getSkill(skillId);
        } catch (err) {
          console.warn("[chatbot-post-reading] could not load skill detail", err);
        }
      }

      const personalPractice = findObjectivePersonalPractice({
        skillDetail,
        sourceMessage,
        skillId,
        objectiveId: completionObjectiveId,
      });

      if (personalPractice) {
        const practiceId = String(personalPractice.progress_item_id || personalPractice.id || "");
        const isPracticeReattempt = Boolean(practiceId && completedItemIdsRef.current.has(practiceId));
        const inviteContent = "Would you like to try a Personal Practice to apply what you've learned?";
        const resolvedSkill = skillDetail ? { ...sourceMessage.skill, ...skillDetail } : sourceMessage.skill;
        if (conversationId) {
          try {
            sessionStorage.setItem(`empathy_chat_flow_${conversationId}`, JSON.stringify({
              flowAction: "personal_practice_invite",
              flowIndex: nextIndex,
              content: inviteContent,
              skill: resolvedSkill,
              learningObjective: sourceMessage.learningObjective,
              recommendedActivity: personalPractice,
              followupActivity: sourceMessage.followupActivity ?? null,
              personalPracticeCompleted: isPracticeReattempt,
              isPracticeReattempt,
            }));
          } catch {}
        }
        addMessage({
          id: createId(),
          role: "assistant",
          content: inviteContent,
          timestamp: ts(),
          skill: resolvedSkill,
          flowAction: "personal_practice_invite",
          flowIndex: nextIndex,
          learningSteps: flowSteps,
          recommendedActivity: personalPractice,
          followupActivity: sourceMessage.followupActivity ?? null,
          personalPracticeCompleted: isPracticeReattempt,
          isPracticeReattempt,
          learningObjective: sourceMessage.learningObjective,
          interactionId: sourceMessage.interactionId,
          progressItemId: personalPractice.progress_item_id || personalPractice.id,
          progressObjectiveId: personalPractice.progress_objective_id || completionObjectiveId,
          progressItemType: personalPractice.progress_item_type || personalPractice.type,
        });
      }
      return true;
    }

    if (!nextStep) {
      addMessage({
        id: createId(),
        role: "assistant",
        content: "Thanks for completing this step. You can continue chatting whenever you're ready.",
        timestamp: ts(),
      });
      return;
    }

    const nextAction = action === "learn"
      ? "understanding"
      : action === "understanding"
        ? "activity"
        : action === "activity"
          ? "practice"
        : action === "complete"
          ? "practice"
          : undefined;
    if (nextAction === "activity") {
      const entry = resolveStep3Entry({
        sourceMessage,
        nextStep,
        completedItemIds: completedItemIdsRef.current,
        recommendedItemIds: recommendedItemIdsRef.current,
      });
      if (entry.kind === "complete") {
        if (conversationId) {
          try { sessionStorage.removeItem(`empathy_chat_flow_${conversationId}`); } catch {}
        }
        const hasObjectiveContext = Boolean(
          (sourceMessage.skill?.id || sourceMessage.skill?.skill_id || sourceMessage.skill?.chapter_id)
          && (idOf(sourceMessage.learningObjective) || sourceMessage.progressObjectiveId)
        );
        if (hasObjectiveContext) {
          await recommendNextObjective(
            sourceMessage,
            null,
            "You've already completed the personal practice and activities for this objective.",
          );
          return true;
        }
        addMessage({
          id: createId(),
          role: "assistant",
          content: entry.content,
          timestamp: ts(),
        });
        return true;
      }
      const targetActivity = entry.activity || sourceMessage.recommendedActivity;
      const targetId = String(targetActivity?.progress_item_id || targetActivity?.id || targetActivity?.item_id || "");
      if (targetId) recommendedItemIdsRef.current.add(targetId);
      if (conversationId) {
        try {
          sessionStorage.setItem(`empathy_chat_flow_${conversationId}`, JSON.stringify({
            flowAction: entry.flowAction,
            flowIndex: nextIndex,
            step: entry.step,
            content: entry.content,
            recommendedActivity: targetActivity,
            followupActivity: entry.kind === "followup_activity" ? null : sourceMessage.followupActivity,
            personalPracticeCompleted: entry.kind === "followup_activity" ? true : sourceMessage.personalPracticeCompleted,
            isPracticeReattempt: Boolean(entry.isPracticeReattempt),
          }));
        } catch {}
      }
      addMessage({
        id: createId(),
        role: "assistant",
        content: entry.content,
        timestamp: ts(),
        skill: sourceMessage.skill,
        step: entry.step,
        flowAction: entry.flowAction,
        flowIndex: nextIndex,
        learningSteps: flowSteps,
        recommendedActivity: targetActivity,
        followupActivity: entry.kind === "followup_activity" ? null : sourceMessage.followupActivity,
        personalPracticeCompleted: entry.kind === "followup_activity" ? true : sourceMessage.personalPracticeCompleted,
        isPracticeReattempt: Boolean(entry.isPracticeReattempt),
        learningObjective: sourceMessage.learningObjective,
        interactionId: sourceMessage.interactionId,
        progressItemId: targetActivity?.progress_item_id || targetActivity?.id || sourceMessage.progressItemId,
        progressObjectiveId: targetActivity?.progress_objective_id || targetActivity?.objective_id || sourceMessage.progressObjectiveId,
        progressItemType: targetActivity?.progress_item_type || targetActivity?.type || sourceMessage.progressItemType,
      });
      return true;
    }

    const nextContent = nextAction === "understanding"
      ? "Before we continue, let's check that the explanation is clear."
      : nextAction === "activity"
        ? "Great. Let's continue with the approved activity."
      : nextAction === "complete"
          ? "Let's try the activity step."
        : nextAction === "practice"
            ? "Thanks for trying the first step. Let's check one idea from what we explored."
          : "Let's continue.";

    addMessage({
      id: createId(),
      role: "assistant",
      content: nextContent,
      timestamp: ts(),
      skill: sourceMessage.skill,
      step: nextStep,
      flowAction: nextAction,
      flowIndex: nextIndex,
      learningSteps: flowSteps,
      recommendedActivity: sourceMessage.recommendedActivity,
      followupActivity: sourceMessage.followupActivity,
      personalPracticeCompleted: sourceMessage.personalPracticeCompleted,
      learningObjective: sourceMessage.learningObjective,
      interactionId: sourceMessage.interactionId,
      progressItemId: sourceMessage.progressItemId,
      progressObjectiveId: sourceMessage.progressObjectiveId,
      progressItemType: sourceMessage.progressItemType,
    });
    return true;
  };

  const openActivityModal = async (msg) => {
    setActivityModalError("");
    if (msg?.id && !msg?.flowHandled) {
      setStartedActivityIds((prev) => {
        const next = new Set(prev);
        next.add(msg.id);
        return next;
      });
    }
    setActiveActivityMessage(msg);
    const baseActivity = resolveModalActivity(msg);
    const skillId = msg?.skill?.skill_id || msg?.skill?.id || msg?.skill?.chapter_id;
    const objectiveId = msg?.progressObjectiveId
      || baseActivity?.progress_objective_id
      || baseActivity?.objective_id
      || idOf(msg?.learningObjective);
    const activityId = baseActivity?.progress_item_id || baseActivity?.id;
    const needsHtmlAsset = (
      (baseActivity?.activity_mode === "interactive_html" || activityId === "activity_04_01")
      && !baseActivity?.asset_path
    );
    if ((!isActivityDataComplete(baseActivity) || needsHtmlAsset) && skillId && activityId) {
      try {
        const skillDetail = await getSkill(skillId);
        const resolved = resolveContentActivityFromSkill({
          skillDetail,
          skillId,
          objectiveId,
          activityId,
        });
        const matchedItem = resolved || (skillDetail?.objectives || [])
          .flatMap((obj) => [
            ...(obj?.items || []),
            ...(obj?.activities || []),
            ...(obj?.videos || []),
            ...(obj?.grounding_practices || []),
            ...(obj?.reflection ? [obj.reflection] : []),
          ])
          .find((item) => item?.item_id === activityId || item?.id === activityId);
        if (matchedItem) {
          const safeItem = { ...matchedItem };
          delete safeItem.best_answer;
          const enriched = {
            ...baseActivity,
            ...safeItem,
            id: activityId,
            skill_id: safeItem.skill_id || baseActivity?.skill_id || skillId,
            objective_id: safeItem.objective_id || baseActivity?.objective_id || objectiveId,
            progress_item_id: baseActivity?.progress_item_id || activityId,
            progress_item_type: baseActivity?.progress_item_type || safeItem.type || "activity",
            progress_objective_id: baseActivity?.progress_objective_id || safeItem.objective_id || objectiveId,
            ...(safeItem.skill_title || baseActivity?.skill_title || msg?.skill?.skill_title || msg?.skill?.title
              ? { skill_title: safeItem.skill_title || baseActivity?.skill_title || msg?.skill?.skill_title || msg?.skill?.title }
              : {}),
            ...(safeItem.objective_title || baseActivity?.objective_title || msg?.learningObjective?.objective_title || msg?.learningObjective?.title
              ? { objective_title: safeItem.objective_title || baseActivity?.objective_title || msg?.learningObjective?.objective_title || msg?.learningObjective?.title }
              : {}),
          };
          setActiveActivityMessage((current) => (
            current?.id === msg.id
              ? {
                ...current,
                recommendedActivity: enriched,
                step: current.step ? { ...current.step, activity: enriched } : current.step,
              }
              : current
          ));
        }
      } catch (err) {
        console.warn("[activity-modal] could not enrich activity from skill content", err);
      }
    }
  };

  return (
    <div className="chat-page chat-page--seek flex h-full min-h-0 flex-col overflow-hidden p-2 sm:p-4">
      {/* Unified Glassmorphism Chat & Message Composer Container */}
      <div className="chat-unified-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl backdrop-blur-md">
        
        {/* Chat Header - Integrated in panel's top header with collapse toggle */}
        <div
          className={`chat-panel__header shrink-0 backdrop-blur-md transition-all duration-300 ease-in-out ${
            headerExpanded ? "py-2.5 px-4" : "py-1.5 px-3 chat-panel__header--collapsed"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            {headerExpanded ? (
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[var(--app-accent-subtle)] text-[var(--app-accent)] flex items-center justify-center shrink-0 shadow-xs border border-[var(--app-border)]">
                  <MessageSquare size={16} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <h1 className="text-sm sm:text-base font-semibold text-[var(--app-text)] truncate">
                      Chat With EmpathyGuru
                    </h1>
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50/90 text-emerald-700 border border-emerald-200/80 shrink-0 shadow-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Online Companion
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--app-text-muted)] truncate hidden sm:block">
                    SEEK Learning &amp; Emotional Support
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-[var(--app-text-muted)] min-w-0">
                <div className="w-6 h-6 rounded-lg bg-[var(--app-accent-subtle)] text-[var(--app-accent)] flex items-center justify-center shrink-0">
                  <MessageSquare size={13} />
                </div>
                <span className="font-semibold text-xs text-[var(--app-text)] truncate">Chat With EmpathyGuru</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Online" />
              </div>
            )}

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleNewChat}
                data-testid="new-chat-button"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--app-accent-subtle)] text-[var(--app-accent)] hover:opacity-90 border border-[var(--app-border)] transition-all cursor-pointer"
                title={t("chat.startNewChat")}
                aria-label={t("chat.newChat")}
              >
                <MessageSquarePlus size={14} />
                <span>{t("chat.newChat")}</span>
              </button>
              <button
                type="button"
                onClick={() => setHeaderExpanded((prev) => !prev)}
                className="p-1.5 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-white/60 transition-colors"
                title={headerExpanded ? "Collapse chat header" : "Expand chat header"}
                aria-label={headerExpanded ? "Collapse chat header" : "Expand chat header"}
              >
                {headerExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>
          </div>
        </div>

        {/* Messages History - Central flexible area, scrolls independently */}
        <div className="chat-messages-area flex min-h-0 flex-1 flex-col overflow-hidden">
          <ChatWindow
            messages={messages}
            isLoading={isLoading}
            onFlowMessage={handleFlowMessage}
            onOpenActivity={openActivityModal}
            selectedAnswers={selectedAnswers}
            startedActivityIds={startedActivityIds}
            suggestedQuestions={suggestedQuestions}
            onSuggestedQuestionSelect={(question) => handleSend(question)}
          />
        </div>

        {/* Message Input Composer - Fixed at the bottom of the chat panel, matching message width */}
        <div className="chat-composer-container shrink-0 px-3 sm:px-4 pb-2 sm:pb-2.5 pt-0">
          <ChatInputArea
            onSend={handleSend}
            isLoading={isLoading}
            disabled={isSafetyBlocked(safetyStatus)}
            answerStyle={answerStyle}
            onAnswerStyleChange={setAnswerStyle}
          />
        </div>
      </div>

      <ActivityPopupModal
        isOpen={Boolean(activeActivityMessage)}
        activity={resolveModalActivity(activeActivityMessage)}
        isCompleted={Boolean(activeActivityMessage?.flowHandled)}
        isSubmitting={activityModalSubmitting}
        submitError={activityModalError}
        onSubmit={async (submissionText, submissionOptions) => {
          if (!activeActivityMessage || activityModalSubmitting) return false;
          const modalActivity = resolveModalActivity(activeActivityMessage);
          const allowReattempt = Boolean(
            activeActivityMessage.isPracticeReattempt
            || submissionOptions?.isPracticeReattempt
            || submissionOptions?.isReflectionReattempt
            || modalActivity?.type === "reflection"
            || modalActivity?.type === "practice"
            || modalActivity?.category === "grounding_practice"
            || String(modalActivity?.display_category || "").trim().toLowerCase() === "personal practice"
          );
          if (activeActivityMessage.flowHandled && !allowReattempt) return true;
          setActivityModalSubmitting(true);
          setActivityModalError("");
          try {
            const completed = await handleFlowMessage(
              submissionText,
              "activity",
              activeActivityMessage,
              submissionOptions,
            );
            return Boolean(completed);
          } finally {
            setActivityModalSubmitting(false);
          }
        }}
        onInterruptToChat={async (messageText) => {
          if (activityModalSubmitting) return;
          setActivityModalError("");
          setActiveActivityMessage(null);
          const trimmed = typeof messageText === "string" ? messageText.trim() : "";
          if (trimmed) {
            await handleSend(trimmed, answerStyle);
          }
        }}
        onClose={() => {
          if (activityModalSubmitting) return;
          setActivityModalError("");
          setActiveActivityMessage(null);
        }}
      />

      {safetyStatus && getSafetyGateMode(safetyStatus) && (
        <SafetyGate
          mode={getSafetyGateMode(safetyStatus)}
          status={safetyStatus}
          onSubmit={handleSafetyScreening}
          onRefreshStatus={handleRefreshSafetyStatus}
          loading={screeningLoading}
          error={screeningError}
        />
      )}
    </div>
  );
}
