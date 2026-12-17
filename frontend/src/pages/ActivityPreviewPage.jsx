import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock, Play } from "lucide-react";
import { getSkill, getSkills } from "../api/contentApi";
import progressApi from "../api/progressApi";
import ActivityRunner from "../components/content/ActivityRunner";
import {
  getActivityId,
  loadActivityPreviewSnapshot,
  saveActivityPreviewSnapshot,
} from "../utils/activityPreview";
import {
  detectActivityRendererType,
  isActivityDataComplete,
  resolveContentActivityFromSkill,
} from "../utils/embeddedActivityMeta";

export default function ActivityPreviewPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const activityId = searchParams.get("activityId") || "";
  const paramSkillId = searchParams.get("skillId") || "";
  const paramObjectiveId = searchParams.get("objectiveId") || "";
  const paramItemType = searchParams.get("itemType") || "";
  const paramAssetPath = searchParams.get("assetPath") || "";
  const paramTitle = searchParams.get("title") || "";

  const [activity, setActivity] = useState(null);
  const [skillId, setSkillId] = useState(paramSkillId);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isCompleted, setIsCompleted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [savedReflection, setSavedReflection] = useState("");
  const [quizScore, setQuizScore] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadActivity() {
      if (!activityId) {
        setLoadError("No activity ID was provided for this preview.");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError("");

      const snapshot = loadActivityPreviewSnapshot(activityId);
      const snapshotActivity = snapshot?.activity || null;
      const resolvedSkillId =
        paramSkillId ||
        snapshot?.skillId ||
        snapshotActivity?.skill_id ||
        snapshotActivity?.chapter_id ||
        "";
      const resolvedObjectiveId =
        paramObjectiveId ||
        snapshot?.objectiveId ||
        snapshotActivity?.objective_id ||
        "";
      const resolvedItemType =
        paramItemType ||
        snapshot?.itemType ||
        snapshotActivity?.type ||
        snapshotActivity?.item_type ||
        "";

      if (snapshotActivity) {
        setActivity(snapshotActivity);
        setSkillId(resolvedSkillId);
        setIsCompleted(Boolean(snapshot.isCompleted));
        setSavedReflection(typeof snapshot.savedReflection === "string" ? snapshot.savedReflection : "");
        setQuizScore(snapshot.quizScore ?? null);
        if (isActivityDataComplete(snapshotActivity)) {
          setIsLoading(false);
        }
      }

      try {
        let currentActivity = snapshotActivity;
        let currentSkillId = resolvedSkillId;

        if (!isActivityDataComplete(currentActivity)) {
          if (currentSkillId) {
            const freshSkill = await getSkill(currentSkillId);
            const resolved = resolveContentActivityFromSkill({
              skillDetail: freshSkill,
              skillId: currentSkillId,
              objectiveId: resolvedObjectiveId,
              activityId,
              fallbackActivity: snapshotActivity,
              itemType: resolvedItemType,
            });
            if (resolved) {
              currentActivity = resolved;
            }
          } else {
            const allSkills = await getSkills();
            for (const skill of allSkills) {
              const candidateSkillId = skill?.skill_id || skill?.id || "";
              const resolved = resolveContentActivityFromSkill({
                skillDetail: skill,
                skillId: candidateSkillId,
                objectiveId: resolvedObjectiveId,
                activityId,
                fallbackActivity: snapshotActivity,
                itemType: resolvedItemType,
              });
              if (resolved) {
                currentActivity = resolved;
                currentSkillId = candidateSkillId;
                break;
              }
            }
          }
        }

        if (cancelled) return;

        if (!currentActivity && paramAssetPath && /\.html(?:[?#].*)?$/i.test(paramAssetPath.trim())) {
          currentActivity = {
            id: activityId,
            item_id: activityId,
            skill_id: currentSkillId || undefined,
            objective_id: resolvedObjectiveId || undefined,
            type: resolvedItemType || "activity",
            title: paramTitle || "Interactive Activity",
            activity_mode: "interactive_html",
            asset_path: paramAssetPath.trim(),
          };
        }

        if (!currentActivity) {
          setLoadError("Unable to load this activity. Please return to the learning page and try again.");
          setIsLoading(false);
          return;
        }

        if (paramAssetPath && !currentActivity.asset_path) {
          currentActivity = { ...currentActivity, asset_path: paramAssetPath.trim() };
        }
        if (paramTitle && !currentActivity.title) {
          currentActivity = { ...currentActivity, title: paramTitle };
        }

        setActivity(currentActivity);
        if (currentSkillId) {
          setSkillId(currentSkillId);
          try {
            const progress = await progressApi.getProgress(currentSkillId);
            if (!cancelled && Array.isArray(progress?.completed_item_ids)) {
              setIsCompleted(progress.completed_item_ids.includes(activityId));
            }
          } catch {
            // Keep snapshot completion state if progress fetch fails.
          }
        }
        setIsLoading(false);
      } catch (err) {
        if (cancelled) return;
        if (!snapshotActivity) {
          setLoadError(err?.message || "Unable to load this activity.");
        }
        setIsLoading(false);
      }
    }

    loadActivity();
    return () => {
      cancelled = true;
    };
  }, [activityId, paramSkillId, paramObjectiveId, paramItemType, paramAssetPath, paramTitle]);

  const resolvedId = getActivityId(activity) || activityId;
  const rendererType = detectActivityRendererType(activity);
  const title = activity?.title && activity.title !== "No activity selected"
    ? activity.title
    : isLoading
      ? "Loading activity..."
      : rendererType === "reflection_text"
        ? "Reflection"
        : "Activity Preview";
  const activityMode = activity?.interaction_type
    || (activity?.type === "reflection" ? "reflective" : "practical");
  const badge = rendererType === "video"
    ? "Video"
    : rendererType === "quiz"
      ? "Quiz"
      : activityMode === "reflective"
        ? "Reflection"
        : "Try this";
  const showBadge = badge.toLowerCase() !== title.toLowerCase();

  const handleSubmit = async (_submissionText, submissionOptions = {}) => {
    const targetSkillId = skillId || activity?.skill_id || activity?.chapter_id;
    const targetActivityId = resolvedId;
    if (!targetActivityId || isSubmitting) return false;

    const isQuiz = Boolean(submissionOptions.quizSubmission) || rendererType === "quiz";
    if (!isQuiz && isCompleted) {
      return true;
    }

    if (!targetSkillId) {
      setSubmitError("This activity is missing its skill identifier and cannot be saved from this tab.");
      return false;
    }

    setIsSubmitting(true);
    setSubmitError("");
    try {
      let quizPayload;
      let reflectionPayload;

      if (isQuiz && submissionOptions.answers) {
        quizPayload = { answers: submissionOptions.answers };
      } else {
        const reflectionText = submissionOptions.activityReflectionText
          || submissionOptions.activityDetails?.reflection
          || (rendererType === "reflection_text" ? submissionOptions.activityResponse : "");
        const detailResponses =
          submissionOptions.activityDetails?.responses && typeof submissionOptions.activityDetails.responses === "object"
            ? Object.values(submissionOptions.activityDetails.responses)
                .filter((v) => typeof v === "string" && v.trim())
                .map((v) => v.trim())
            : [];
        const reflectionResponses =
          Array.isArray(submissionOptions.activityReflectionResponses) && submissionOptions.activityReflectionResponses.length > 0
            ? submissionOptions.activityReflectionResponses
            : detailResponses;
        if ((typeof reflectionText === "string" && reflectionText.trim()) || (Array.isArray(reflectionResponses) && reflectionResponses.length > 0)) {
          reflectionPayload = {
            ...(typeof reflectionText === "string" && reflectionText.trim() ? { reflection_text: reflectionText.trim() } : {}),
            ...(Array.isArray(reflectionResponses) && reflectionResponses.length > 0 ? { reflection_responses: reflectionResponses } : {}),
          };
        }
      }

      const itemType = isQuiz
        ? "quiz"
        : paramItemType || activity?.type || activity?.item_type || "activity";

      const saved = await progressApi.completeItem(
        targetSkillId,
        targetActivityId,
        itemType,
        "activity_preview",
        quizPayload,
        reflectionPayload,
        {
          objectiveId: paramObjectiveId || activity?.objective_id,
          completionItem: activity,
          completionEvidencePayload: submissionOptions.activityDetails
            || submissionOptions.completionEvidencePayload,
        },
      );

      const nextCompleted = isQuiz ? saved?.quiz_passed === true : true;
      if (nextCompleted) {
        setIsCompleted(true);
        saveActivityPreviewSnapshot(targetActivityId, {
          activity,
          skillId: targetSkillId,
          objectiveId: paramObjectiveId || activity?.objective_id || "",
          itemType,
          isCompleted: true,
          savedReflection: reflectionPayload?.reflection_text || savedReflection,
          quizScore: isQuiz ? (saved?.quiz_score ?? saved?.score ?? quizScore) : quizScore,
        });
      }

      if (isQuiz) {
        const questionsCount = Array.isArray(activity?.questions) ? activity.questions.length : 0;
        const passingScore = saved?.passing_score ?? activity?.passing_score ?? 80;
        return {
          ok: true,
          quizResult: {
            correct: saved?.quiz_correct ?? 0,
            total: saved?.quiz_total ?? questionsCount,
            score: saved?.quiz_score ?? saved?.score ?? 0,
            passingScore,
            completed: saved?.quiz_passed === true,
            skillCompleted: saved?.skill_completed === true,
            isSkillQuiz: Boolean(saved?.final_quiz),
            objectiveCompleted: saved?.objective_completed === true,
            completedObjective: saved?.completed_objective,
            nextObjective: saved?.next_incomplete_objective,
            missingCompletionItems: saved?.missing_completion_items || [],
          },
        };
      }

      return true;
    } catch (submitErr) {
      setSubmitError(submitErr?.data?.error || submitErr?.message || "Unable to save your progress.");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    navigate("/content");
  };

  return (
    <div className="min-h-screen bg-slate-50 px-3 py-5 sm:px-6 sm:py-8 font-sans">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-xs hover:bg-gray-50 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Skills
          </button>
          <span className="text-xs font-medium text-gray-500">Empathy Guru Activity Preview</span>
        </div>

        <div className="flex flex-col rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b border-gray-100 bg-emerald-50/70 px-4 py-3.5 sm:px-6 sm:py-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-xs">
                <Play size={16} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {showBadge && (
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                      {badge}
                    </span>
                  )}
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
                <h1 className="mt-0.5 text-lg font-semibold text-gray-900">
                  {title}
                </h1>
              </div>
            </div>
          </div>

          <div className="px-4 py-4 sm:px-6 sm:py-5 space-y-4">
            <ActivityRunner
              key={resolvedId || "preview"}
              activity={activity}
              isLoading={isLoading}
              loadError={loadError}
              isCompleted={isCompleted}
              isSubmitting={isSubmitting}
              submitError={submitError}
              continueLabel="Done"
              closeLabel="Back to Skills"
              savedReflection={savedReflection}
              quizScore={quizScore}
              onSubmit={handleSubmit}
              onClose={handleBack}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
