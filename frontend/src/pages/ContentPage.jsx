//pages/ContentPage.jsx
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronRight, ExternalLink, MessageCircle } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { getSkill, getSkills } from "../api/contentApi";
import progressApi from '../api/progressApi';
import ActivityPopupModal from "../components/chat/ActivityPopupModal";
import CompassionInActionSection, {
  PostVideoRecommendations,
} from "../components/content/CompassionInAction";
import {
  SKILL_8_VIDEO_ID,
  getSkill8PostVideoRecommendations,
} from "../utils/skill8VideoRecommendations";
import {
  SKILL_2_LATE_ASSIGNMENT_ID,
  SKILL_2_REEL_ACTIVITY_ID,
  SKILL_2_REEL_VIDEO_ID,
  SKILL_2_REFLECTION_ID,
  SKILL_2_VIDEO_ID,
  getSkill2PostVideoRecommendations,
} from "../utils/skill2VideoRecommendations";
import {
  getUserFacingActivityType,
  isActivityDataComplete,
  normalizeEmbeddedActivity,
  playableVideoUrlOf,
  resolveContentActivityFromSkill,
  resolveEntityId as idOf,
} from "../utils/embeddedActivityMeta";
import { filterContentPageSkill } from "../utils/contentPageFilter";
import {
  getIntroductionVideoForSkill,
  normalizeIntroVideoLanguage,
} from "../utils/introductionVideos";
import { ambientSoundManager } from "../theme/ambientSoundManager";
import "./ContentPage.css";

const listOf = (value) => Array.isArray(value) ? value : [];
const titleOf = (item) => typeof item === "string" ? item : item?.title || item?.name || item?.label || item?.objective || item?.text || item?.term || "Untitled learning item";
const descriptionOf = (item) => typeof item === "string" ? "" : item?.description || item?.summary || item?.content || item?.details || item?.objective_description || item?.objectiveDescription || item?.definition || "";
const learningContentPreviewOf = (item) => {
  if (!item || typeof item === "string") return "";
  const direct = item.description || item.summary || "";
  if (typeof direct === "string" && direct.trim()) return direct.trim();
  const fromSections = Array.isArray(item.sections)
    ? item.sections
        .map((sec) => sec?.content || sec?.heading || "")
        .filter(Boolean)
        .join(" ")
    : "";
  const raw = (fromSections || item.content || "").trim();
  if (!raw) return "Open to read the full learning content.";
  const normalized = raw.replace(/\s+/g, " ");
  return normalized.length > 180 ? `${normalized.slice(0, 177).trimEnd()}...` : normalized;
};
const typeOf = (item, fallback = "learning_item") => String(item?.item_type || item?.type || fallback).toLowerCase();
const keyOf = (item, index, prefix) => `${prefix}-${idOf(item) || titleOf(item)}-${index}`;
const detailList = (detail, keys) => {
  const candidates = Array.isArray(keys) ? keys : [keys];
  const sources = [detail, detail?.skill, detail?.data, detail?.result, detail?.payload];
  for (const source of sources) {
    for (const key of candidates) {
      const value = source?.[key];
      if (Array.isArray(value)) return value;
      if (value && Array.isArray(value.items)) return value.items;
      if (value && Array.isArray(value.data)) return value.data;
    }
  }
  return [];
};
const findObjectiveIdForItem = (skillDetail, itemId) => {
  const objectives = detailList(skillDetail, ["objectives", "learning_objectives"]);
  const itemCollections = [
    "items",
    "learning_items",
    "activities",
    "videos",
    "reflections",
    "grounding_practices",
  ];
  const objective = objectives.find((entry) => (
    itemCollections.some((key) => listOf(entry?.[key]).some((item) => idOf(item) === itemId))
  ));
  return idOf(objective) || "";
};
const findContentItemForId = (skillDetail, itemId) => {
  const objectives = detailList(skillDetail, ["objectives", "learning_objectives"]);
  const collections = [
    "items",
    "learning_items",
    "learning_content",
    "activities",
    "videos",
    "reflections",
    "grounding_practices",
  ];
  for (const objective of objectives) {
    const item = collections
      .flatMap((key) => listOf(objective?.[key]))
      .find((entry) => idOf(entry) === itemId);
    if (item) return item;
    for (const key of ["quiz", "reflection"]) {
      if (idOf(objective?.[key]) === itemId) return objective[key];
    }
  }
  return null;
};
const normalizeActivity = normalizeEmbeddedActivity;
const normalizeConcepts = (rawConcepts, definitions = []) => {
  const definitionMap = new Map();
  for (const item of listOf(definitions)) {
    const term = typeof item === "string" ? item : item?.term || item?.name || item?.title || item?.label;
    if (!term) continue;
    definitionMap.set(String(term).trim().toLowerCase(), typeof item === "string" ? "" : item?.definition || item?.description || item?.details || "");
  }

  return listOf(rawConcepts)
    .map((concept) => {
      if (typeof concept === "string") {
        const term = concept.trim();
        return { title: term, description: definitionMap.get(term.toLowerCase()) || "" };
      }
      if (concept && typeof concept === "object") {
        const term = titleOf(concept);
        const definition = descriptionOf(concept) || definitionMap.get(String(term).trim().toLowerCase()) || "";
        return { title: term, description: definition };
      }
      return null;
    })
    .filter(Boolean);
};

const progressStatusOf = (percentage, t) => {
  const value = Number(percentage) || 0;
  if (value <= 0) return t ? t("common.notStarted") : "Not Started";
  if (value < 50) return t ? t("common.exploring") : "Exploring";
  if (value < 100) return t ? t("common.developing") : "Developing";
  return t ? t("common.completed") : "Completed";
};

function SkillList({ skills, progressBySkill, onSelect }) {
  const { t } = useTranslation();
  return <section className="content-skills" aria-label={t("content.learningSkillsAria")}>
    {skills.map((skill, index) => {
      const skillId = idOf(skill);
      const progress = Math.round(Number(progressBySkill[skillId]?.skill?.progress ?? progressBySkill[skillId]?.progress ?? 0) || 0);
      const statusLabel = progressStatusOf(progress, t);
      return <button className="skill-card" type="button" key={keyOf(skill, index, "skill")} onClick={() => onSelect(skillId)}>
        <span className="skill-card__number">{String(index + 1).padStart(2, "0")}</span>
        <span className="skill-card__body">
          <span className="skill-card__title">{titleOf(skill)}</span>
          <span className="skill-card__description">{descriptionOf(skill)}</span>
          <div className="progress-bar" style={{ marginTop: "8px" }} aria-label={t("common.percentCompleteLower", { percent: progress })}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <span className="skill-card__footer">
            <span>{t("common.percentComplete", { percent: progress })} · {statusLabel}</span>
            <ChevronRight size={18} />
          </span>
        </span>
      </button>;
    })}
  </section>;
}

function ChatbotLink({ skillId }) {
  const { t } = useTranslation();
  const chatPath = skillId ? `/chat?skill=${encodeURIComponent(skillId)}` : "/chat";
  return <Link to={chatPath} className="content-chatbot-link" aria-label={t("content.openChatbotAria")} title={t("content.openChatbotTitle")}>
    <MessageCircle size={19} aria-hidden="true" />
    <span>{t("content.askAi")}</span>
  </Link>;
}

function BackToSkillsButton({ onClick }) {
  const { t } = useTranslation();
  return (
    <div className="content-back-bar">
      <button type="button" className="content-back" onClick={onClick} aria-label={t("content.backToSkills")}>
        <ArrowLeft size={16} strokeWidth={2.25} aria-hidden="true" />
        <span>{t("content.backToSkills")}</span>
      </button>
    </div>
  );
}

const SKILL_1_VIDEO_ID = "video_01_01";
const SKILL_1_BODYMAP_ID = "activity_01_01_viva_bodymap";
const SKILL_3_VIDEO_ID = "video_03_01";
const SKILL_3_VIDEO_ACTIVITY_ID = "Video-Based_Activity_03_01";
const SKILL_6_VIDEO_ID = "video_06_01";

function Skill8Detail({ detail, progress, justCompletedVideoId, onComplete, onOpenActivity, completingId }) {
  const { i18n } = useTranslation();
  const [expandedConcept, setExpandedConcept] = useState(null);
  const [introVideoLang, setIntroVideoLang] = useState(() => normalizeIntroVideoLanguage(i18n?.language) || "en");
  const skill = detail?.skill || detail;
  const skillId = idOf(skill) || "skill_08";
  const isSkill08 = skillId === "skill_08";
  const isSkill06 = skillId === "skill_06";
  const isSkill03 = skillId === "skill_03";
  const isSkill01 = skillId === "skill_01";
  const isSkill04 = skillId === "skill_04";

  useEffect(() => {
    const appLang = normalizeIntroVideoLanguage(i18n?.language);
    if (appLang) {
      setIntroVideoLang(appLang);
    }
  }, [i18n?.language, skillId]);

  const introVideo = getIntroductionVideoForSkill(skillId, introVideoLang);
  const introVideoSourceId = introVideo?.src ? `intro-video:${skillId}:${introVideo.src}` : null;

  useEffect(() => {
    if (!introVideoSourceId) return undefined;
    return () => {
      ambientSoundManager.resumeAfterVideo(introVideoSourceId);
    };
  }, [introVideoSourceId]);
  const objectives = detailList(detail, ["objectives", "learning_objectives"]);
  const definitions = detailList(detail, ["definitions", "concept_definitions", "definitionList"]);
  const rawConcepts = detailList(detail, ["key_concepts", "keyConcepts", "concepts", "learning_concepts", "learningConcepts"]);
  const concepts = normalizeConcepts(rawConcepts, definitions);
  const skillExamples = detailList(detail, ["examples"]);
  const skillInstructions = detailList(detail, ["instructions"]);
  const skillResources = detailList(detail, ["resources", "reference_materials", "referenceMaterials", "support_materials"]);
  const skillSummary = typeof (skill?.summary || detail?.summary) === "string" ? (skill?.summary || detail?.summary) : "";
  const finalQuiz = skill?.quiz || skill?.final_quiz || detail?.quiz || detail?.final_quiz;
  const completedIds = new Set(progress?.completed_item_ids || []);
  const completedObjectiveIds = new Set(progress?.completed_objective_ids || []);
  const savedReflections = progress?.reflections || {};
  const quizScores = progress?.quiz_scores || {};
  const skillProgress = Number(progress?.skill?.progress ?? progress?.progress ?? 0) || 0;

  const allActivities = objectives.flatMap((obj) => listOf(obj?.activities));
  const skill1BodyMapActivity = allActivities.find((a) => idOf(a) === SKILL_1_BODYMAP_ID) || null;
  const skill2ReflectionItem = objectives
    .map((obj) => obj?.reflection)
    .find((ref) => idOf(ref) === SKILL_2_REFLECTION_ID) || null;
  const skill3VideoActivity = allActivities.find((a) => idOf(a) === SKILL_3_VIDEO_ACTIVITY_ID) || null;
  const postVideoRecommendations = isSkill08
    ? getSkill8PostVideoRecommendations({
        skillId: "skill_08",
        completedItemIds: completedIds,
        activities: allActivities,
      })
    : isSkill03 && completedIds.has(SKILL_3_VIDEO_ID) && skill3VideoActivity
      ? [
          {
            activityId: SKILL_3_VIDEO_ACTIVITY_ID,
            itemType: "activity",
            typeLabel: skill3VideoActivity.display_category || "Video-Based Activity",
            title: skill3VideoActivity.title || "Video-Based Activity – Multiple Choice Questions",
            description: skill3VideoActivity.group_subtitle || skill3VideoActivity.instructions || "",
            activity: skill3VideoActivity,
            completed: completedIds.has(SKILL_3_VIDEO_ACTIVITY_ID),
          },
        ]
    : skillId === "skill_02"
      ? getSkill2PostVideoRecommendations({
          skillId: "skill_02",
          videoId: SKILL_2_VIDEO_ID,
          completedItemIds: completedIds,
          activities: allActivities,
          reflectionItem: skill2ReflectionItem,
        })
      : isSkill01 && completedIds.has(SKILL_1_VIDEO_ID) && skill1BodyMapActivity
        ? [
            {
              activityId: SKILL_1_BODYMAP_ID,
              itemType: "activity",
              typeLabel: skill1BodyMapActivity.display_category || "Video-Based Activity",
              title: skill1BodyMapActivity.title || "Viva Voce Body Map: Notice Your Sensations",
              description: skill1BodyMapActivity.instructions || skill1BodyMapActivity.scenario || "",
              activity: skill1BodyMapActivity,
              completed: completedIds.has(SKILL_1_BODYMAP_ID),
            },
          ]
        : [];
  const skill2ReelRecommendations = skillId === "skill_02"
    ? getSkill2PostVideoRecommendations({
        skillId: "skill_02",
        videoId: SKILL_2_REEL_VIDEO_ID,
        completedItemIds: completedIds,
        activities: allActivities,
      })
    : [];

  // Determine mandatory items across all objectives
  const mandatoryItems = objectives.flatMap((obj) => {
    const reqSet = new Set(listOf(obj?.required_items));
    const candidates = [
      ...listOf(obj?.learning_content),
      ...listOf(obj?.videos).filter((v) => (!isSkill01 && !isSkill04) || Boolean(playableVideoUrlOf(v))),
      ...listOf(obj?.activities).filter((a) => !a?.optional),
      ...(isSkill01 && obj?.reflection ? [obj.reflection] : []),
    ];
    return reqSet.size > 0
      ? candidates.filter((item) => reqSet.has(idOf(item)))
      : candidates;
  });
  const uncompletedRequiredObjectives = listOf(progress?.skill?.objectives).filter(
    (obj) => listOf(obj?.required_item_ids).length > 0 && !obj?.completed,
  );
  const remainingMandatory = mandatoryItems.filter((item) => !completedIds.has(idOf(item)));
  const finalQuizUnlocked = Boolean(
    progress?.skill?.final_quiz?.unlocked ?? (mandatoryItems.length > 0 && remainingMandatory.length === 0)
  );
  const finalQuizId = idOf(finalQuiz) || "quiz_08_final";
  const finalQuizScore = quizScores[finalQuizId];
  const finalQuizPassing = finalQuiz?.passing_score || progress?.skill?.final_quiz?.passing_score || 90;
  const finalQuizPassed = Boolean(
    progress?.skill?.final_quiz?.passed ??
      (completedIds.has(finalQuizId) && typeof finalQuizScore === "number" && finalQuizScore >= finalQuizPassing)
  );

  return (
    <div className="skill-detail">
      <header className="skill-detail__hero">
        <div className="skill-detail__headline">
          <p className="content-page__eyebrow">Learning skill</p>
          <h1>{titleOf(skill)}</h1>
          <p>{descriptionOf(skill)}</p>
        </div>

        <div className="skill-detail__progress" aria-label="Skill progress">
          <div className="skill-detail__progress-header">
            <span>Progress</span>
            <strong>{Math.round(skillProgress)}%</strong>
          </div>
          <div className="progress-bar">
            <span style={{ width: `${skillProgress}%` }} />
          </div>
        </div>
      </header>

      <section className="meta-panel">
        <div className="meta-panel__stat">
          <span>{objectives.length}</span>
          <small>Objectives</small>
        </div>
        <div className="meta-panel__stat">
          <span>{mandatoryItems.length}</span>
          <small>Required items</small>
        </div>
        {finalQuiz && (
          <div className="meta-panel__stat">
            <span>1</span>
            <small>Final Quiz</small>
          </div>
        )}
      </section>

      {introVideo && (
        <section className="panel-block intro-video-section" aria-label="Introduction Video">
          <div className="panel-block__header intro-video-section__header">
            <div>
              <span className="objective-card__index">Introduction</span>
              <h2 style={{ marginTop: "4px" }}>{introVideo.title}</h2>
              {introVideo.description && (
                <p className="intro-video-section__description">{introVideo.description}</p>
              )}
            </div>
            {introVideo.variants && introVideo.variants.length > 1 && (
              <div className="intro-video-lang-tabs" role="group" aria-label="Introduction video language">
                {introVideo.variants.map((variant) => {
                  const isActive = (introVideo.language || "en") === variant.code;
                  return (
                    <button
                      key={variant.code}
                      type="button"
                      className={`intro-video-lang-tab${isActive ? " is-active" : ""}`}
                      aria-pressed={isActive}
                      onClick={() => setIntroVideoLang(variant.code)}
                    >
                      {variant.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="intro-video-player-wrap">
            <video
              key={introVideo.src}
              className="intro-video-player"
              controls
              preload="metadata"
              playsInline
              src={introVideo.src}
              onPlay={() => ambientSoundManager.suspendForVideo(introVideoSourceId)}
              onEnded={() => ambientSoundManager.resumeAfterVideo(introVideoSourceId)}
            >
              Your browser does not support the video tag.
            </video>
          </div>
        </section>
      )}

      {objectives.map((objective, idx) => {
        const objId = idOf(objective);
        const objDone = completedObjectiveIds.has(objId);
        const learningContent = listOf(objective?.learning_content);
        const videos = isSkill01
          ? listOf(objective?.videos).filter((v) => Boolean(playableVideoUrlOf(v)))
          : listOf(objective?.videos);
        const activities = listOf(objective?.activities);
        const isGroundingCategory = (a) => a?.category === "grounding_practice" || a?.category === "grounding";
        const interactiveActivities = activities.filter(
          (a) =>
            !a?.optional
            && !isGroundingCategory(a)
            && !(isSkill01 && idOf(a) === SKILL_1_BODYMAP_ID)
            && !(isSkill08 && a?.activity_type === "videobased_activity")
            && !(
              skillId === "skill_02"
              && (idOf(a) === SKILL_2_LATE_ASSIGNMENT_ID || idOf(a) === SKILL_2_REEL_ACTIVITY_ID)
            ),
        );
        const groundingActivities = [
          ...activities.filter((a) => a?.optional || isGroundingCategory(a)),
          ...listOf(objective?.grounding_practices).map((g) => ({
            ...normalizeActivity(g),
            category: "grounding_practice",
            optional: g?.optional ?? true,
          })),
        ];
        const rawReflectionItem = objective?.reflection || null;
        const isGenericReflection =
          String(rawReflectionItem?.question || "").trim() ===
          "How does this objective apply to your personal experience?";
        const reflectionItem =
          isGenericReflection ||
          (skillId === "skill_02" && idOf(rawReflectionItem) === SKILL_2_REFLECTION_ID)
            ? null
            : rawReflectionItem;

        return (
          <section className="panel-block" key={objId || idx}>
            <div className="panel-block__header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span className="objective-card__index">{String(idx + 1).padStart(2, "0")}</span>
                <h2 style={{ marginTop: "4px" }}>{objective?.objective_title || titleOf(objective)}</h2>
              </div>
              <span className={`objective-card__status ${objDone ? "is-complete" : "is-pending"}`}>
                {objDone ? "✓ Completed" : "○ In progress"}
              </span>
            </div>

            {/* 1. Learning Content */}
            {learningContent.map((lc, lcIdx) => {
              const lcId = idOf(lc);
              const lcDone = lcId ? completedIds.has(lcId) : false;
              const openLearningContent = () => {
                if (!lcId) return;
                onOpenActivity({
                  skillId,
                  objectiveId: objId,
                  activityId: lcId,
                  activity: { ...lc, type: lc?.type || "text", objective_id: objId },
                  itemType: "text",
                });
              };
              return (
                <div
                  className="learning-item-card learning-item-card--clickable"
                  key={lcId || lcIdx}
                  style={{ marginBottom: "12px" }}
                  onClick={openLearningContent}
                >
                  <div className="learning-item-card__top">
                    <span className="learning-item-card__type">Learning Content</span>
                    <span className={`status ${lcDone ? "status--done" : "status--pending"}`}>
                      {lcDone ? "Completed" : (listOf(objective?.required_items).length > 0 && !listOf(objective?.required_items).includes(lcId)) ? "Reading" : "Required"}
                    </span>
                  </div>
                  <h4>{titleOf(lc)}</h4>
                  <p className="learning-item-card__preview">{learningContentPreviewOf(lc)}</p>
                  <div className="learning-item-card__footer">
                    <span className={`status ${lcDone ? "status--done" : "status--pending"}`}>
                      {lcDone ? "Read ✓" : "Unread"}
                    </span>
                    <button
                      type="button"
                      className="mini-button"
                      disabled={!lcId}
                      onClick={(event) => {
                        event.stopPropagation();
                        openLearningContent();
                      }}
                    >
                      {lcDone ? "Review Content" : "Read Content"}
                    </button>
                  </div>
                </div>
              );
            })}

            {/* 2. Videos & Interactive Activities */}
            {videos.map((video, vIdx) => {
              const videoId = idOf(video);
              const vDone = videoId ? completedIds.has(videoId) : false;
              const videoUrl = playableVideoUrlOf(video);
              return (
                <div className="learning-item-card" key={videoId || vIdx} style={{ marginBottom: "12px" }}>
                  <div className="learning-item-card__top">
                    <span className="learning-item-card__type">Video</span>
                    <span className={`status ${vDone ? "status--done" : "status--pending"}`}>
                      {vDone ? "Completed" : "Required"}
                    </span>
                  </div>
                  <h4>{titleOf(video)}</h4>
                  <p>{descriptionOf(video)}</p>
                  <div className="learning-item-card__footer">
                    {(videoUrl || isSkill06 || isSkill03) ? (
                      <button
                        type="button"
                        className="mini-button"
                        onClick={() => onOpenActivity({
                          skillId,
                          objectiveId: objId,
                          activityId: videoId,
                          activity: { ...video, type: "video", objective_id: objId },
                          itemType: "video",
                        })}
                      >
                        {vDone ? "Review Video" : videoUrl ? "Watch Video" : "Preview Video"}
                      </button>
                    ) : (
                      <span className="status status--pending">Video unavailable</span>
                    )}
                  </div>
                  {(videoId === SKILL_8_VIDEO_ID || videoId === SKILL_6_VIDEO_ID || videoId === SKILL_3_VIDEO_ID || videoId === SKILL_2_VIDEO_ID || videoId === SKILL_2_REEL_VIDEO_ID || videoId === SKILL_1_VIDEO_ID) && (() => {
                    const recsForVideo =
                      videoId === SKILL_2_REEL_VIDEO_ID ? skill2ReelRecommendations : postVideoRecommendations;
                    const recVideoTitle =
                      videoId === SKILL_2_REEL_VIDEO_ID
                        ? "Pause Before You Post"
                        : videoId === SKILL_2_VIDEO_ID
                          ? "Late Assignment Submission"
                          : videoId === SKILL_1_VIDEO_ID
                            ? "Calming the Body and Mind"
                            : videoId === SKILL_3_VIDEO_ID
                              ? "Put Out the Spark"
                              : videoId === SKILL_6_VIDEO_ID
                                ? "Three Questions – A Naikan Practice"
                                : "Kind and Firm";
                    return (
                      <PostVideoRecommendations
                        recommendations={recsForVideo}
                        justCompletedVideo={justCompletedVideoId === videoId}
                        videoTitle={recVideoTitle}
                        onStartActivity={(recId) => {
                          const rec = recsForVideo.find((r) => r.activityId === recId) || null;
                          const recActivity = rec?.activity || null;
                          const recType = rec?.itemType || "activity";
                          onOpenActivity({
                            skillId,
                            objectiveId: recActivity?.objective_id || objId,
                            activityId: recId,
                            activity: recActivity,
                            itemType: recType,
                            ...(recType === "reflection" ? { savedReflection: savedReflections[recId] || "" } : {}),
                          });
                        }}
                      />
                    );
                  })()}
                </div>
              );
            })}

            {interactiveActivities.map((activity, aIdx) => {
              const activityId = idOf(activity);
              const aDone = activityId ? completedIds.has(activityId) : false;
              const videoUnlocked = !activity?.requires_video || completedIds.has(activity.requires_video);
              return (
                <div className="learning-item-card" key={activityId || aIdx} style={{ marginBottom: "12px" }}>
                  <div className="learning-item-card__top">
                    <span className="learning-item-card__type">{getUserFacingActivityType(activity)}</span>
                    <span className={`status ${aDone ? "status--done" : "status--pending"}`}>
                      {aDone ? "Completed" : videoUnlocked ? "Required" : "Locked"}
                    </span>
                  </div>
                  <h4>{titleOf(activity)}</h4>
                  {(descriptionOf(activity) || activity.instructions) && (
                    <p>{descriptionOf(activity) || activity.instructions}</p>
                  )}
                  {!videoUnlocked ? (
                    <p className="status status--pending" role="status">
                      Complete the video above to unlock this video-based activity.
                    </p>
                  ) : (
                    <div className="learning-item-card__footer">
                      <button
                        type="button"
                        className="mini-button"
                        disabled={!activityId}
                        onClick={() => onOpenActivity({
                          skillId,
                          objectiveId: objId,
                          activityId,
                          activity: { ...activity, type: activity.type || "activity", objective_id: objId },
                          itemType: activity.type || "activity",
                        })}
                      >
                        {aDone ? "Review Activity" : "Start Activity"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {/* 3. Reflection */}
            {reflectionItem && (() => {
              const refId = idOf(reflectionItem);
              const refDone = refId ? completedIds.has(refId) : false;
              const savedText = refId ? savedReflections[refId] : "";
              const reflectionUnlocked = !reflectionItem?.requires_video || completedIds.has(reflectionItem.requires_video);
              return (
                <div className="learning-item-card" style={{ marginTop: "12px" }}>
                  <div className="learning-item-card__top">
                    <span className="learning-item-card__type">{reflectionItem.display_category || "Reflection"}</span>
                    <span className={`status ${refDone ? "status--done" : "status--pending"}`}>
                      {refDone ? "Saved" : reflectionUnlocked ? (isSkill01 ? "Not Required" : "Optional") : "Locked"}
                    </span>
                  </div>
                  <h4>{reflectionItem?.title || "Reflection"}</h4>
                  {reflectionItem?.question && <p>{reflectionItem.question}</p>}
                  {!reflectionItem?.question && Array.isArray(reflectionItem?.questions) && reflectionItem.questions.length > 0 && (
                    <ul style={{ margin: "6px 0 0", paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "4px" }}>
                      {reflectionItem.questions.map((q, qIdx) => (
                        <li key={qIdx}>{q}</li>
                      ))}
                    </ul>
                  )}
                  {!reflectionUnlocked ? (
                    <p className="status status--pending" role="status">
                      Complete the video above to unlock this reflection.
                    </p>
                  ) : (
                    <div className="learning-item-card__footer">
                      <button
                        type="button"
                        className="mini-button"
                        disabled={!refId}
                        onClick={() => onOpenActivity({
                          skillId,
                          objectiveId: objId,
                          activityId: refId,
                          activity: {
                            ...reflectionItem,
                            type: "reflection",
                            skill_id: skillId,
                            objective_id: objId,
                            skill_title: detail?.skill_title || detail?.title || "",
                            objective_title: objective?.objective_title || objective?.title || "",
                          },
                          itemType: "reflection",
                          savedReflection: savedText || "",
                        })}
                      >
                        {refDone ? "Review Reflection" : "Open Reflection"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 4. Grounding / Optional Practice */}
            {groundingActivities.map((practice, pIdx) => {
              const practiceId = idOf(practice);
              const pDone = practiceId ? completedIds.has(practiceId) : false;
              const isRequiredPractice = listOf(objective?.required_items).includes(practiceId);
              const practiceLabel = practice?.display_category || (
                (practice?.category === "grounding_practice" || practice?.category === "grounding")
                  ? (isRequiredPractice ? "Grounding Practice" : "Optional Grounding Practice")
                  : (isRequiredPractice ? "Practice" : "Optional Practice")
              );
              return (
                <div className="learning-item-card" key={practiceId || pIdx} style={{ marginTop: "12px" }}>
                  <div className="learning-item-card__top">
                    <span className="learning-item-card__type">{practiceLabel}</span>
                    <span className={`status ${pDone ? "status--done" : "status--pending"}`}>
                      {pDone ? "Completed" : (isRequiredPractice ? "Required" : "Optional")}
                    </span>
                  </div>
                  <h4>{titleOf(practice)}</h4>
                  {(descriptionOf(practice) || practice.instructions) && (
                    <p>{descriptionOf(practice) || practice.instructions}</p>
                  )}
                  <div className="learning-item-card__footer">
                    <button
                      type="button"
                      className="mini-button"
                      disabled={!practiceId}
                      onClick={() => onOpenActivity({
                        skillId,
                        objectiveId: objId,
                        activityId: practiceId,
                        activity: { ...practice, type: practice.type || "activity", objective_id: objId },
                        itemType: practice.type || "activity",
                      })}
                    >
                      {pDone ? "Review Practice" : "Start Practice"}
                    </button>
                  </div>
                </div>
              );
            })}

            {/* 5. Per-Objective Quiz (when skill does not use a single final quiz) */}
            {!finalQuiz && objective?.quiz && listOf(objective.quiz.questions).length > 0 && (() => {
              const objQuiz = objective.quiz;
              const objQuizId = idOf(objQuiz);
              const objQuizPassing = objQuiz?.passing_score || 90;
              const objQuizScore = objQuizId ? quizScores[objQuizId] : undefined;
              const objQuizPassed = Boolean(
                objQuizId && completedIds.has(objQuizId) && typeof objQuizScore === "number" && objQuizScore >= objQuizPassing,
              );
              const objQuizRequired = listOf(objective?.required_items).includes(objQuizId);
              return (
                <div className="learning-item-card" style={{ marginTop: "12px" }}>
                  <div className="learning-item-card__top">
                    <span className="learning-item-card__type">Quiz</span>
                    <span className="learning-item-card__duration">
                      {listOf(objQuiz.questions).length} {listOf(objQuiz.questions).length === 1 ? "Question" : "Questions"} · Pass: {objQuizPassing}%
                    </span>
                  </div>
                  <h4>{titleOf(objQuiz) !== "Untitled learning item" ? titleOf(objQuiz) : `${objective?.objective_title || "Objective"} Quiz`}</h4>
                  <div className="learning-item-card__footer">
                    <span className={`status ${objQuizPassed ? "status--done" : "status--pending"}`}>
                      {objQuizPassed
                        ? `Passed (${objQuizScore ?? objQuizPassing}%)`
                        : typeof objQuizScore === "number"
                          ? `Last attempt: ${objQuizScore}% (Need ${objQuizPassing}%)`
                          : objQuizRequired ? "Required" : "Optional"}
                    </span>
                    <button
                      type="button"
                      className="mini-button"
                      disabled={!objQuizId}
                      onClick={() => onOpenActivity({
                        skillId,
                        objectiveId: objId,
                        activityId: objQuizId,
                        activity: { ...objQuiz, id: objQuizId, type: "quiz", objective_id: objId },
                        itemType: "quiz",
                        quizScore: objQuizScore,
                      })}
                    >
                      {objQuizPassed ? "Review / Retake Quiz" : typeof objQuizScore === "number" ? "Retry Quiz" : "Start Quiz"}
                    </button>
                  </div>
                </div>
              );
            })()}
          </section>
        );
      })}

      {/* Key Concepts & Skill Overview (hidden for all 8 skills) */}
      {false && (concepts.length > 0 || skillSummary || skillExamples.length > 0 || skillInstructions.length > 0 || skillResources.length > 0) && (
        <section className="panel-block">
          <div className="panel-block__header">
            <h2>Key Concepts &amp; Overview</h2>
          </div>
          {skillSummary && (
            <p style={{ marginBottom: "14px", lineHeight: 1.6 }}>{skillSummary}</p>
          )}
          {concepts.length > 0 && (
            <div className="concept-grid" style={{ marginBottom: (skillExamples.length || skillInstructions.length || skillResources.length) ? "16px" : 0 }}>
              {concepts.map((concept, index) => {
                const conceptKey = `${titleOf(concept)}-${index}`;
                const isOpen = expandedConcept === conceptKey;
                return (
                  <div className={`concept-card ${isOpen ? "is-expanded" : ""}`} key={keyOf(concept, index, "concept")}>
                    <button type="button" className="concept-card__trigger" onClick={() => setExpandedConcept(isOpen ? null : conceptKey)}>
                      <span>{titleOf(concept)}</span>
                      <ChevronRight size={16} />
                    </button>
                    {isOpen && <p>{descriptionOf(concept) || "This key concept explains an important idea in this learning skill."}</p>}
                  </div>
                );
              })}
            </div>
          )}
          {skillExamples.length > 0 && (
            <div style={{ marginTop: "12px" }}>
              <h3 style={{ fontSize: "0.98rem", marginBottom: "6px" }}>Examples</h3>
              <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "4px" }}>
                {skillExamples.map((ex, i) => (
                  <li key={i}>{typeof ex === "string" ? ex : titleOf(ex)}</li>
                ))}
              </ul>
            </div>
          )}
          {skillInstructions.length > 0 && (
            <div style={{ marginTop: "12px" }}>
              <h3 style={{ fontSize: "0.98rem", marginBottom: "6px" }}>How to Practice</h3>
              <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "4px" }}>
                {skillInstructions.map((inst, i) => (
                  <li key={i}>{typeof inst === "string" ? inst : titleOf(inst)}</li>
                ))}
              </ul>
            </div>
          )}
          {skillResources.length > 0 && (
            <div style={{ marginTop: "12px" }}>
              <h3 style={{ fontSize: "0.98rem", marginBottom: "6px" }}>Resources</h3>
              <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "4px" }}>
                {skillResources.map((res, i) => (
                  <li key={i}>{typeof res === "string" ? res : titleOf(res)}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Single Skill Final Quiz */}
      <section className="panel-block">
        <div className="path-grid">
          <article className="path-card path-card--check">
            <span className="path-card__badge">Check</span>
            <h3>Quiz</h3>
            {finalQuiz ? (
              <div className="learning-item-card">
                <div className="learning-item-card__top">
                  <span className="learning-item-card__type">Final Quiz</span>
                  <span className="learning-item-card__duration">
                    {listOf(finalQuiz.questions).length} Q · Pass: {finalQuizPassing}%
                  </span>
                </div>
                <h4>{titleOf(finalQuiz)}</h4>
                <p>{finalQuiz?.instructions || descriptionOf(finalQuiz) || "Check your understanding and reinforce key ideas."}</p>
                {!finalQuizUnlocked ? (
                  <p className="status status--pending" role="status">
                    Complete all required objectives in this skill to unlock
                    {/*{uncompletedRequiredObjectives.length > 0
                      ? ` (${uncompletedRequiredObjectives.length} remaining).`
                      : remainingMandatory.length > 0
                        ? ` (${remainingMandatory.length} remaining).`
                        : "."}*/}
                  </p>
                ) : (
                  <div className="learning-item-card__footer">
                    <span className={`status ${finalQuizPassed ? "status--done" : "status--pending"}`}>
                      {finalQuizPassed
                        ? `Passed (${finalQuizScore ?? finalQuizPassing}%)`
                        : typeof finalQuizScore === "number"
                          ? `Last attempt: ${finalQuizScore}% (Need ${finalQuizPassing}%)`
                          : "Unlocked"}
                    </span>
                    <button
                      type="button"
                      className="mini-button"
                      disabled={!finalQuizId}
                      onClick={() => onOpenActivity({
                        skillId,
                        objectiveId: finalQuiz?.objective_id || "",
                        activityId: finalQuizId,
                        activity: { ...finalQuiz, id: finalQuizId, type: "quiz" },
                        itemType: "quiz",
                        quizScore: finalQuizScore,
                      })}
                    >
                      {finalQuizPassed ? "Review / Retake" : typeof finalQuizScore === "number" ? "Retry quiz" : "Start quiz"}
                    </button>
                  </div>
                )}
              </div>
            ) : <p className="empty-state">No quiz is available for this skill yet.</p>}
          </article>
        </div>
      </section>
    </div>
  );
}

function SkillDetail({ detail, progress, justCompletedVideoId, completingId, onComplete, onOpenActivity }) {
  const [expandedConcept, setExpandedConcept] = useState(null);
  const rawSkillId = idOf(detail?.skill || detail);
  if (rawSkillId === "skill_08" || rawSkillId === "skill_07" || rawSkillId === "skill_06" || rawSkillId === "skill_05" || rawSkillId === "skill_04" || rawSkillId === "skill_03" || rawSkillId === "skill_02" || rawSkillId === "skill_01") {
    return (
      <Skill8Detail
        detail={detail}
        progress={progress}
        justCompletedVideoId={justCompletedVideoId}
        completingId={completingId}
        onComplete={onComplete}
        onOpenActivity={onOpenActivity}
      />
    );
  }
  const filteredDetail = filterContentPageSkill(detail);
  const skill = filteredDetail?.skill || filteredDetail;
  const objectives = detailList(filteredDetail, ["objectives", "learning_objectives", "learningObjectives", "goals", "learning_goals"]);
  const definitions = detailList(filteredDetail, ["definitions", "concept_definitions", "definitionList"]);
  const rawConcepts = detailList(filteredDetail, ["key_concepts", "keyConcepts", "concepts", "learning_concepts", "learningConcepts"]);
  const concepts = normalizeConcepts(rawConcepts, definitions);
  const learningItems = objectives.flatMap((objective) => (
    listOf(objective?.items || objective?.learning_items).map((item) => ({
      ...item,
      objective_id: objective.objective_id || objective.id,
    }))
  )).map(normalizeActivity);
  const skillId = idOf(skill);
  const texts = learningItems.filter((item) => typeOf(item) === "text");
  const activities = learningItems.filter((item) => ["activity", "practice"].includes(typeOf(item)));
  const compassionDragDrop = activities.find((item) => idOf(item) === "Activity_08_02");
  const compassionMcq = activities.find((item) => idOf(item) === "Video-Based_Activity_08_03");
  const standardActivities = skillId === "skill_08"
    ? []
    : activities.filter(
        (item) => !["Activity_08_02", "Video-Based_Activity_08_03"].includes(idOf(item))
      );
  const displayedActivitiesCount = skillId === "skill_08"
    ? (compassionDragDrop ? 1 : 0) + (compassionMcq ? 1 : 0)
    : activities.length;
  const videos = learningItems.filter((item) => typeOf(item) === "video");
  const skillQuizRaw =
    skill?.quiz
    || skill?.final_quiz
    || filteredDetail?.quiz
    || filteredDetail?.final_quiz
    || detail?.quiz
    || detail?.final_quiz;
  const skillQuiz =
    skillQuizRaw && listOf(skillQuizRaw?.questions).length > 0
      ? { ...skillQuizRaw, type: "quiz" }
      : null;
  const objectiveQuizzes = learningItems.filter(
    (item) => ["quiz", "assessment"].includes(typeOf(item)) && listOf(item?.questions).length > 0
  );
  const quizzes = skillQuiz ? [skillQuiz] : objectiveQuizzes;
  const finalQuizMeta = progress?.skill?.final_quiz || null;
  const uncompletedRequiredObjectives = listOf(progress?.skill?.objectives).filter(
    (obj) => listOf(obj?.required_item_ids).length > 0 && !obj?.completed,
  );
  const learnItems = [...texts, ...videos];
  const resources = detailList(filteredDetail, ["resources", "reference_materials", "referenceMaterials", "support_materials"]);
  const reflectionItems = learningItems.filter((item) => typeOf(item) === "reflection");
  const primaryReflectionItem = reflectionItems[0] || null;
  const reflection = skill?.reflection || filteredDetail?.reflection || primaryReflectionItem?.question || "Take a moment to reflect on what you learned.";
  const completedIds = new Set(progress?.completed_item_ids || []);
  const completedObjectiveIds = new Set(progress?.completed_objective_ids || []);
  const savedReflections = progress?.reflections || {};
  const quizScores = progress?.quiz_scores || {};
  const skillProgress = Number(progress?.skill?.progress ?? progress?.progress ?? 0) || 0;

  const postVideoRecommendations = getSkill8PostVideoRecommendations({
    skillId,
    completedItemIds: completedIds,
    activities,
  });

  const formatDuration = (item) => {
    const value = item?.duration || item?.minutes || item?.estimated_time || item?.length;
    if (value === undefined || value === null || value === "") return "";
    if (typeof value === "number") return `${value} min`;
    return String(value);
  };

  return (
    <div className="skill-detail">
      <header className="skill-detail__hero">
        <div className="skill-detail__headline">
          <p className="content-page__eyebrow">Learning skill</p>
          <h1>{titleOf(skill)}</h1>
          <p>{descriptionOf(skill)}</p>
        </div>

        <div className="skill-detail__progress" aria-label="Skill progress">
          <div className="skill-detail__progress-header">
            <span>Progress</span>
            <strong>{Math.round(skillProgress)}%</strong>
          </div>
          <div className="progress-bar">
            <span style={{ width: `${skillProgress}%` }} />
          </div>
        </div>
      </header>

      <section className="meta-panel">
        <div className="meta-panel__stat">
          <span>{objectives.length || 0}</span>
          <small>Objectives</small>
        </div>
        <div className="meta-panel__stat">
          <span>{texts.length || 0}</span>
          <small>Text lessons</small>
        </div>
        <div className="meta-panel__stat">
          <span>{displayedActivitiesCount}</span>
          <small>Activities</small>
        </div>
        <div className="meta-panel__stat">
          <span>{videos.length || 0}</span>
          <small>Videos</small>
        </div>
        <div className="meta-panel__stat">
          <span>{quizzes.length || 0}</span>
          <small>Quizzes</small>
        </div>
      </section>

      <section className="panel-block">
        <div className="panel-block__header">
          <h2>Learning Objectives</h2>
        </div>
        <div className="objective-grid">
          {objectives.length ? objectives.map((objective, index) => {
            const objectiveId = idOf(objective) || objective?.objective_id || objective?.id || titleOf(objective);
            const isComplete = completedObjectiveIds.has(objectiveId) || completedIds.has(objectiveId);
            return (
              <article className="objective-card" key={keyOf(objective, index, "objective")}>
                <span className="objective-card__index">{String(index + 1).padStart(2, "0")}</span>
                <h3>{titleOf(objective)}</h3>
                <p>{descriptionOf(objective) || "Build confidence by practicing this skill in practical ways."}</p>
                <span className={`objective-card__status ${isComplete ? "is-complete" : "is-pending"}`}>
                  {isComplete ? "✓ Completed" : "○ Not started"}
                </span>
              </article>
            );
          }) : <p className="empty-state">No learning objectives are available for this skill yet.</p>}
        </div>
      </section>

      <section className="panel-block">
        <div className="panel-block__header">
          <h2>Key Concepts</h2>
        </div>
        <div className="concept-grid">
          {concepts.length ? concepts.map((concept, index) => {
            const conceptKey = `${titleOf(concept)}-${index}`;
            const isOpen = expandedConcept === conceptKey;
            return (
              <div className={`concept-card ${isOpen ? "is-expanded" : ""}`} key={keyOf(concept, index, "concept")}>
                <button type="button" className="concept-card__trigger" onClick={() => setExpandedConcept(isOpen ? null : conceptKey)}>
                  <span>{titleOf(concept)}</span>
                  <ChevronRight size={16} />
                </button>
                {isOpen && <p>{descriptionOf(concept) || "This key concept explains an important idea in this learning skill."}</p>}
              </div>
            );
          }) : <p className="empty-state">No key concepts are currently listed for this skill.</p>}
        </div>
      </section>

      <section className="panel-block">
        <div className="panel-block__header panel-block__header--stacked">
          <h2>Learning Path</h2>
          <p>Learn → Practice → Check</p>
        </div>

        <div className="path-grid">
          <article className="path-card path-card--learn">
            <span className="path-card__badge">Learn</span>
            <h3>Text and videos</h3>
            {learnItems.length ? learnItems.map((video, index) => {
              const videoId = idOf(video);
              const completed = videoId ? completedIds.has(videoId) : false;
              return (
                <div className="learning-item-card" key={keyOf(video, index, "video")}>
                  <div className="learning-item-card__top">
                    <span className="learning-item-card__type">{typeOf(video) === "text" ? "Text" : "Video"}</span>
                    <span className="learning-item-card__duration">{formatDuration(video) || "Watch"}</span>
                  </div>
                  <h4>{titleOf(video)}</h4>
                  <p>{descriptionOf(video) || "Learn the key ideas behind this skill."}</p>
                  <div className="learning-item-card__footer">
                    <span className={`status ${completed ? "status--done" : "status--pending"}`}>{completed ? "Completed" : "Not started"}</span>
                    {typeOf(video) === "text" ? (
                      <button
                        type="button"
                        className="mini-button"
                        disabled={!videoId}
                        onClick={() => onOpenActivity({
                          skillId,
                          objectiveId: video?.objective_id || "",
                          activityId: videoId,
                          activity: { ...video, type: "text" },
                          itemType: "text",
                        })}
                      >
                        {completed ? "Review Content" : "Read Content"}
                      </button>
                    ) : playableVideoUrlOf(video) ? (
                      <button
                        type="button"
                        className="mini-button"
                        onClick={() => onOpenActivity({
                          skillId,
                          objectiveId: video?.objective_id || "",
                          activityId: videoId,
                          activity: { ...video, type: "video" },
                          itemType: "video",
                        })}
                      >
                        {completed ? "Review Video" : "Watch Video"}
                      </button>
                    ) : (
                      <span className="status status--pending">Video unavailable</span>
                    )}
                  </div>
                </div>
              );
            }) : <p className="empty-state">No videos available for this skill yet.</p>}
            <PostVideoRecommendations
              recommendations={postVideoRecommendations}
              justCompletedVideo={justCompletedVideoId === SKILL_8_VIDEO_ID}
              onStartActivity={(recId) => {
                const recActivity = postVideoRecommendations.find((r) => r.activityId === recId)?.activity || null;
                onOpenActivity({
                  skillId,
                  objectiveId: recActivity?.objective_id || "",
                  activityId: recId,
                  activity: recActivity,
                  itemType: "activity",
                });
              }}
            />
          </article>

          <article className="path-card path-card--practice">
            <span className="path-card__badge">Practice</span>
            <h3>Activities</h3>
            {(compassionDragDrop || compassionMcq) && (
              <CompassionInActionSection
                dragDropActivity={compassionDragDrop}
                mcqActivity={compassionMcq}
                completedIds={completedIds}
                completingId={completingId}
                onComplete={onComplete}
              />
            )}
            {standardActivities.length ? standardActivities.map((activity, index) => {
              const activityId = idOf(activity);
              const completed = activityId ? completedIds.has(activityId) : false;
              return (
                <div className="learning-item-card" key={keyOf(activity, index, "activity")}>
                  <div className="learning-item-card__top">
                    <span className="learning-item-card__type">Activity</span>
                    <span className="learning-item-card__duration">{formatDuration(activity) || "5 min"}</span>
                  </div>
                  <h4>{titleOf(activity)}</h4>
                  <p>{descriptionOf(activity) || activity.instructions || "Practice the skill with a guided exercise."}</p>
                  <div className="learning-item-card__footer">
                    <span className={`status ${completed ? "status--done" : "status--pending"}`}>{completed ? "Completed" : "Not started"}</span>
                    <button
                      type="button"
                      className="mini-button"
                      disabled={!activityId}
                      onClick={() => onOpenActivity({
                        skillId,
                        objectiveId: activity?.objective_id || "",
                        activityId,
                        activity: { ...activity, type: activity.type || "activity" },
                        itemType: activity.type || "activity",
                      })}
                    >
                      {completed ? "Review Activity" : "Start Activity"}
                    </button>
                  </div>
                </div>
              );
            }) : !(compassionDragDrop || compassionMcq) ? <p className="empty-state">No practice activities are available for this skill yet.</p> : null}
          </article>

          <article className="path-card path-card--check">
            <span className="path-card__badge">Check</span>
            <h3>Quiz</h3>
            {quizzes.length ? quizzes.map((quiz, index) => {
              const quizId = idOf(quiz);
              const isSkillLevelQuiz = Boolean(skillQuiz && quizId === idOf(skillQuiz));
              const quizPassing = quiz?.passing_score || (isSkillLevelQuiz ? finalQuizMeta?.passing_score : null) || 90;
              const quizUnlocked = isSkillLevelQuiz ? Boolean(finalQuizMeta?.unlocked) : true;
              const quizScore = quizId ? (quizScores[quizId] ?? (isSkillLevelQuiz ? finalQuizMeta?.score : undefined)) : undefined;
              const completed = isSkillLevelQuiz
                ? Boolean(
                    finalQuizMeta?.passed
                    ?? (quizId && completedIds.has(quizId) && typeof quizScore === "number" && quizScore >= quizPassing)
                  )
                : Boolean(quizId && completedIds.has(quizId));
              return (
                <div className="learning-item-card" key={keyOf(quiz, index, "quiz")}>
                  <div className="learning-item-card__top">
                    <span className="learning-item-card__type">{isSkillLevelQuiz ? "Final Quiz" : "Quiz"}</span>
                    <span className="learning-item-card__duration">
                      {listOf(quiz?.questions).length || quizzes.length} Q · Pass: {quizPassing}%
                    </span>
                  </div>
                  <h4>{titleOf(quiz)}</h4>
                  <p>{quiz?.instructions || descriptionOf(quiz) || "Check your understanding and reinforce key ideas."}</p>
                  {!quizUnlocked ? (
                    <p className="status status--pending" role="status">
                      Complete all required objectives in this skill to unlock
                      {/*{uncompletedRequiredObjectives.length > 0
                        ? ` (${uncompletedRequiredObjectives.length} remaining).`
                        : "."}*/}
                    </p>
                  ) : (
                    <div className="learning-item-card__footer">
                      <span className={`status ${completed ? "status--done" : "status--pending"}`}>
                        {completed
                          ? `Passed (${quizScore ?? quizPassing}%)`
                          : typeof quizScore === "number"
                            ? `Last attempt: ${quizScore}% (Need ${quizPassing}%)`
                            : "Unlocked"}
                      </span>
                      <button
                        type="button"
                        className="mini-button"
                        disabled={!quizId}
                        onClick={() => onOpenActivity({
                          skillId,
                          objectiveId: quiz?.objective_id || "",
                          activityId: quizId,
                          activity: { ...quiz, id: quizId, type: "quiz" },
                          itemType: "quiz",
                          quizScore,
                        })}
                      >
                        {completed ? "Review / Retake" : typeof quizScore === "number" ? "Retry quiz" : "Start quiz"}
                      </button>
                    </div>
                  )}
                </div>
              );
            }) : <p className="empty-state">No quiz is available for this skill yet.</p>}
          </article>
        </div>
      </section>

      {(skill?.reflection || filteredDetail?.reflection || primaryReflectionItem) && (() => {
        const refId = idOf(primaryReflectionItem);
        const refDone = refId ? completedIds.has(refId) : false;
        const savedText = refId ? savedReflections[refId] : "";
        return (
          <section className="panel-block">
            <div className="panel-block__header">
              <h2>Reflect</h2>
            </div>
            <div className="reflection-box">
              <p>{reflection}</p>
              {refId && (
                <div style={{ marginTop: "10px", display: "flex", alignItems: "center", gap: "12px" }}>
                  <span className={`status ${refDone ? "status--done" : "status--pending"}`}>
                    {refDone ? "Saved" : "Optional"}
                  </span>
                  <button
                    type="button"
                    className="mini-button"
                    onClick={() => onOpenActivity({
                      skillId,
                      objectiveId: primaryReflectionItem?.objective_id || "",
                      activityId: refId,
                      activity: { ...primaryReflectionItem, type: "reflection" },
                      itemType: "reflection",
                      savedReflection: savedText || "",
                    })}
                  >
                    {refDone ? "Review Reflection" : "Open Reflection"}
                  </button>
                </div>
              )}
            </div>
          </section>
        );
      })()}

      {resources.length > 0 && (
        <section className="panel-block">
          <div className="panel-block__header">
            <h2>Resources</h2>
          </div>
          <div className="resource-grid">
            {resources.map((resource, index) => (
              <article className="resource-card" key={keyOf(resource, index, "resource")}>
                <span className="resource-card__type">Reference</span>
                <h3>{titleOf(resource)}</h3>
                <p>{descriptionOf(resource) || "Support material for this skill."}</p>
                {resource.url ? (
                  <a href={resource.url} target="_blank" rel="noreferrer" className="resource-link">
                    Open resource <ExternalLink size={14} />
                  </a>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

const EMPTY_MODAL_STATE = {
  isOpen: false,
  skillId: null,
  objectiveId: null,
  activityId: null,
  itemType: "activity",
  activity: null,
  savedReflection: "",
  quizScore: null,
  loading: false,
  loadError: "",
  submitting: false,
  submitError: "",
};

const ContentPage = () => {
  const { i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const selectedSkillId = searchParams.get("skill") || null;
  const normalizedSkillEntryRef = useRef(null);
  const [skills, setSkills] = useState([]);
  const [detail, setDetail] = useState(null);
  const [progressBySkill, setProgressBySkill] = useState({});
  const [overallProgress, setOverallProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [completingId, setCompletingId] = useState(null);
  const [justCompletedVideoId, setJustCompletedVideoId] = useState(null);
  const [modalState, setModalState] = useState(EMPTY_MODAL_STATE);
  const [error, setError] = useState('');

  const loadSkills = async () => {
    try {
      setLoading(true);
      setError('');
      const skillList = await getSkills();
      setSkills(skillList);
      const [allProgress, overall] = await Promise.all([
        progressApi.getAllSkillProgress(skillList.map(idOf)),
        progressApi.getOverallProgress().catch(() => null),
      ]);
      setProgressBySkill(allProgress);
      if (overall) setOverallProgress(overall);
    } catch (loadError) {
      setError(loadError.message || 'Unable to load learning content.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void Promise.resolve().then(() => loadSkills()); }, [i18n.language]);

  useEffect(() => {
    if (!selectedSkillId) {
      setDetail(null);
      setDetailLoading(false);
      setJustCompletedVideoId(null);
      setModalState(EMPTY_MODAL_STATE);
      return undefined;
    }

    let cancelled = false;
    setJustCompletedVideoId(null);
    setModalState(EMPTY_MODAL_STATE);
    setDetailLoading(true);
    setError('');

    getSkill(selectedSkillId)
      .then((loadedDetail) => {
        if (!cancelled) {
          setDetail(loadedDetail);
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setDetail(null);
          setError(loadError.message || 'Unable to load this skill.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedSkillId, i18n.language]);

  useEffect(() => {
    if (!selectedSkillId) {
      normalizedSkillEntryRef.current = null;
      return;
    }
    if (location.state?.fromSkillsList) {
      return;
    }
    const entrySignature = `${location.key}:${selectedSkillId}`;
    if (normalizedSkillEntryRef.current === entrySignature) {
      return;
    }
    normalizedSkillEntryRef.current = entrySignature;

    const listParams = new URLSearchParams(searchParams);
    listParams.delete("skill");
    const listSearch = listParams.toString();
    const listUrl = listSearch ? `/content?${listSearch}` : "/content";
    const skillUrl = `/content?${searchParams.toString()}`;

    navigate(listUrl, { replace: true });
    navigate(skillUrl, { state: { fromSkillsList: true } });
  }, [selectedSkillId, location.key, location.state, searchParams, navigate]);

  const selectSkill = (skillId) => {
    if (!skillId) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("skill", skillId);
    setSearchParams(nextParams, { state: { fromSkillsList: true } });
  };

  const handleBackToSkills = () => {
    setError('');
    setDetail(null);
    setModalState(EMPTY_MODAL_STATE);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("skill");
    const nextSearch = nextParams.toString();
    navigate(nextSearch ? `/content?${nextSearch}` : "/content");
  };

  const markComplete = async (itemId, itemType, activityPayload, objectiveId) => {
    if (!itemId) {
      setError('This learning item is missing its stable ID and cannot be completed yet.');
      return false;
    }
    try {
      setCompletingId(itemId);
      const reflectionPayload =
        activityPayload && typeof activityPayload === 'object' && (activityPayload.reflection || activityPayload.reflection_text)
          ? { reflection_text: activityPayload.reflection_text || activityPayload.reflection }
          : undefined;
      await progressApi.completeItem(
        selectedSkillId,
        itemId,
        itemType,
        'skills_page',
        activityPayload,
        reflectionPayload,
        {
          objectiveId:
            objectiveId
            || activityPayload?.objective_id
            || activityPayload?.objectiveId
            || findObjectiveIdForItem(detail, itemId),
          completionItem: findContentItemForId(detail, itemId),
          completionEvidencePayload: activityPayload,
        },
      );
      const [updated, overall] = await Promise.all([
        progressApi.getProgress(selectedSkillId),
        progressApi.getOverallProgress().catch(() => null),
      ]);
      setProgressBySkill((previous) => ({ ...previous, [selectedSkillId]: updated }));
      if (overall) setOverallProgress(overall);
      return true;
    } catch (completionError) {
      setError(completionError.message || 'Unable to complete this item.');
      return false;
    } finally {
      setCompletingId(null);
    }
  };

  const openActivityModal = async ({
    skillId,
    objectiveId = "",
    activityId,
    activity = null,
    itemType = "activity",
    savedReflection = "",
    quizScore = null,
  }) => {
    const targetSkillId = skillId || selectedSkillId;
    if (!targetSkillId || !activityId) {
      setError('This learning item is missing its stable ID and cannot be opened yet.');
      return;
    }

    const initialResolved = resolveContentActivityFromSkill({
      skillDetail: detail,
      skillId: targetSkillId,
      objectiveId,
      activityId,
      fallbackActivity: activity,
      itemType,
    });
    const hasCompleteInitial = isActivityDataComplete(initialResolved);

    setModalState({
      isOpen: true,
      skillId: targetSkillId,
      objectiveId,
      activityId,
      itemType,
      activity: initialResolved,
      savedReflection,
      quizScore,
      loading: !hasCompleteInitial,
      loadError: "",
      submitting: false,
      submitError: "",
    });

    if (!hasCompleteInitial) {
      try {
        const freshSkill = await getSkill(targetSkillId);
        const resolved = resolveContentActivityFromSkill({
          skillDetail: freshSkill,
          skillId: targetSkillId,
          objectiveId,
          activityId,
          fallbackActivity: activity,
          itemType,
        });
        setModalState((current) => {
          if (!current.isOpen || current.activityId !== activityId) return current;
          if (!resolved) {
            return {
              ...current,
              loading: false,
              loadError: "Unable to load this activity. Please close and try again.",
            };
          }
          return {
            ...current,
            activity: resolved,
            loading: false,
            loadError: "",
          };
        });
      } catch (loadErr) {
        setModalState((current) => (
          current.isOpen && current.activityId === activityId
            ? {
                ...current,
                loading: false,
                loadError: loadErr?.message || "Unable to load this activity.",
              }
            : current
        ));
      }
    }
  };

  const handleModalSubmit = async (_submissionText, submissionOptions = {}) => {
    const targetSkillId = modalState.skillId || selectedSkillId;
    const targetActivityId = modalState.activityId;
    if (!targetSkillId || !targetActivityId || modalState.submitting) return false;

    const currentProgress = progressBySkill[targetSkillId];
    const completedSet = new Set(currentProgress?.completed_item_ids || []);
    const isQuiz = Boolean(submissionOptions.quizSubmission) || modalState.itemType === "quiz";
    const isReflection = modalState.itemType === "reflection" || modalState.activity?.type === "reflection";
    const isPersonalPractice = String(modalState.activity?.display_category || "").trim().toLowerCase() === "personal practice"
      || modalState.activity?.type === "practice"
      || modalState.activity?.category === "grounding_practice"
      || ["guided_practice_steps", "naikan_practice"].includes(modalState.activity?.activity_mode);
    if (!isQuiz && !isReflection && !isPersonalPractice && completedSet.has(targetActivityId)) {
      return true;
    }

    const hasSavedReflection = Boolean(
      typeof currentProgress?.reflections?.[targetActivityId] === "string"
      && currentProgress.reflections[targetActivityId].trim()
    ) || Boolean(
      typeof modalState.savedReflection === "string"
      && modalState.savedReflection.trim()
    );
    const hasSavedPractice = Boolean(currentProgress?.practice_responses?.[targetActivityId]);
    const isReflectionReattempt = isReflection && (
      Boolean(submissionOptions.isReflectionReattempt)
      || completedSet.has(targetActivityId)
      || hasSavedReflection
    );
    const isPracticeReattempt = isPersonalPractice && !isReflection && (
      Boolean(submissionOptions.isPracticeReattempt)
      || completedSet.has(targetActivityId)
      || hasSavedPractice
    );
    const isReattempt = isReflectionReattempt || isPracticeReattempt;

    setModalState((current) => ({ ...current, submitting: true, submitError: "" }));
    setCompletingId(targetActivityId);
    try {
      let quizPayload;
      let reflectionPayload;

      if (isQuiz && submissionOptions.answers) {
        quizPayload = { answers: submissionOptions.answers };
      } else {
        const reflectionText = submissionOptions.activityReflectionText
          || submissionOptions.activityDetails?.reflection
          || (modalState.itemType === "reflection" ? submissionOptions.activityResponse : "");
        const reflectionResponses = submissionOptions.activityReflectionResponses;
        if ((typeof reflectionText === "string" && reflectionText.trim()) || (Array.isArray(reflectionResponses) && reflectionResponses.length > 0)) {
          reflectionPayload = {
            ...(typeof reflectionText === "string" && reflectionText.trim() ? { reflection_text: reflectionText.trim() } : {}),
            ...(Array.isArray(reflectionResponses) && reflectionResponses.length > 0 ? { reflection_responses: reflectionResponses } : {}),
            ...(isReattempt ? { reattempt: true } : {}),
          };
        }
      }

      const saved = await progressApi.completeItem(
        targetSkillId,
        targetActivityId,
        isQuiz ? "quiz" : modalState.itemType || "activity",
        "skills_page",
        quizPayload,
        reflectionPayload,
        {
          objectiveId: modalState.objectiveId || modalState.activity?.objective_id,
          completionItem: modalState.activity,
          completionEvidencePayload: submissionOptions.activityDetails
            || submissionOptions.completionEvidencePayload,
          ...(isReattempt ? { reattempt: true } : {}),
        },
      );

      if (saved?.reattempt === true || isReattempt) {
        const updatedReflectionText = reflectionPayload?.reflection_text
          || saved?.reflections?.[targetActivityId]
          || "";
        const updatedPracticeResponse = saved?.practice_responses?.[targetActivityId]
          || submissionOptions.activityDetails
          || submissionOptions.completionEvidencePayload
          || null;
        setProgressBySkill((previous) => {
          const existing = previous[targetSkillId] || {};
          return {
            ...previous,
            [targetSkillId]: {
              ...existing,
              reflections: {
                ...(existing.reflections || {}),
                ...(updatedReflectionText ? { [targetActivityId]: updatedReflectionText } : {}),
              },
              practice_responses: {
                ...(existing.practice_responses || {}),
                ...(updatedPracticeResponse ? { [targetActivityId]: updatedPracticeResponse } : {}),
              },
            },
          };
        });
        setModalState((current) => ({
          ...current,
          submitting: false,
          savedReflection: updatedReflectionText || current.savedReflection,
        }));
      } else {
        const [updatedProgress, overall] = await Promise.all([
          progressApi.getProgress(targetSkillId),
          progressApi.getOverallProgress().catch(() => null),
        ]);
        setProgressBySkill((previous) => ({ ...previous, [targetSkillId]: updatedProgress }));
        if (overall) setOverallProgress(overall);
      }

      if (
        targetActivityId === SKILL_8_VIDEO_ID ||
        targetActivityId === SKILL_6_VIDEO_ID ||
        targetActivityId === SKILL_3_VIDEO_ID ||
        targetActivityId === SKILL_2_REEL_VIDEO_ID ||
        targetActivityId === SKILL_2_VIDEO_ID ||
        targetActivityId === SKILL_1_VIDEO_ID
      ) {
        setJustCompletedVideoId(targetActivityId);
      }

      if (isQuiz) {
        const questionsCount = Array.isArray(modalState.activity?.questions) ? modalState.activity.questions.length : 0;
        const passingScore = saved?.passing_score ?? modalState.activity?.passing_score ?? 90;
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
      setModalState((current) => ({
        ...current,
        submitError: submitErr?.data?.error || submitErr?.message || "Unable to save your progress.",
      }));
      return false;
    } finally {
      setCompletingId(null);
      setModalState((current) => ({ ...current, submitting: false }));
    }
  };

  const activeProgress = progressBySkill[modalState.skillId || selectedSkillId];
  const activeCompletedIds = new Set(activeProgress?.completed_item_ids || []);
  const modalIsCompleted = Boolean(modalState.activityId && activeCompletedIds.has(modalState.activityId));

  if (selectedSkillId) return (
    <div className="content-page">
      <BackToSkillsButton onClick={handleBackToSkills} />
      {error && <p className="content-page__error">{error}</p>}
      {detailLoading ? (
        <p className="content-page__loading">Loading skill details...</p>
      ) : detail && (
        <SkillDetail
          key={selectedSkillId}
          detail={detail}
          progress={progressBySkill[selectedSkillId]}
          justCompletedVideoId={justCompletedVideoId}
          completingId={completingId}
          onComplete={markComplete}
          onOpenActivity={openActivityModal}
        />
      )}
      <ChatbotLink skillId={selectedSkillId} />
      <ActivityPopupModal
        isOpen={modalState.isOpen}
        activity={modalState.activity}
        isLoading={modalState.loading}
        loadError={modalState.loadError}
        isCompleted={modalIsCompleted}
        isSubmitting={modalState.submitting}
        submitError={modalState.submitError}
        continueLabel="Done"
        savedReflection={modalState.savedReflection}
        quizScore={modalState.quizScore}
        onSubmit={handleModalSubmit}
        onClose={() => {
          if (modalState.submitting) return;
          setModalState(EMPTY_MODAL_STATE);
        }}
      />
    </div>
  );

  const completedCount = skills.filter((skill) => (progressBySkill[idOf(skill)]?.skill?.progress ?? progressBySkill[idOf(skill)]?.progress) === 100).length;
  const startedCount = skills.filter((skill) => (progressBySkill[idOf(skill)]?.completed_item_ids || []).length > 0).length;
  const computedAvgProgress = skills.length
    ? Math.round(skills.reduce((sum, skill) => sum + (Number(progressBySkill[idOf(skill)]?.skill?.progress ?? progressBySkill[idOf(skill)]?.progress ?? 0) || 0), 0) / skills.length)
    : 0;
  const overallPercent = Math.round(Number(overallProgress?.overall_progress ?? computedAvgProgress) || 0);
  const completedItemsCount = overallProgress?.completed_items;
  const totalItemsCount = overallProgress?.total_learning_items ?? overallProgress?.total_items;
  return <div className="content-page">
      <header className="content-page__header">
        <p className="content-page__eyebrow">Your learning path</p>
        <h1 className="content-page__title">Learning skills</h1>

        <p className="content-page__subtitle">
          Follow each skill from objectives to completed learning items.
        </p>

        <div className="content-page__stats">
          <div className="content-page__stat">
            <span className="content-page__stat-number">{overallPercent}%</span>
            <span className="content-page__stat-label">overall ({progressStatusOf(overallPercent)})</span>
          </div>

          <div className="content-page__stat-divider" />

          <div className="content-page__stat">
            <span className="content-page__stat-number">{completedCount}</span>
            <span className="content-page__stat-label">of {skills.length} skills completed</span>
          </div>

          <div className="content-page__stat-divider" />

          <div className="content-page__stat">
            <span className="content-page__stat-number">{startedCount}</span>
            <span className="content-page__stat-label">skills started</span>
          </div>

          {typeof completedItemsCount === "number" && typeof totalItemsCount === "number" && (
            <>
              <div className="content-page__stat-divider" />
              <div className="content-page__stat">
                <span className="content-page__stat-number">{completedItemsCount}</span>
                <span className="content-page__stat-label">of {totalItemsCount} items completed</span>
              </div>
            </>
          )}
        </div>

        <div className="progress-bar" style={{ marginTop: "14px", maxWidth: "480px" }} aria-label={`Overall progress ${overallPercent}%`}>
          <span style={{ width: `${overallPercent}%` }} />
        </div>
      </header>

      <div className={`content-page__grid${loading ? ' content-page__grid--loading' : ''}`}>
        {error && <p className="content-page__error">{error}</p>}
        {loading && <p className="content-page__loading">Loading learning content...</p>}
        {!loading && <SkillList skills={skills} progressBySkill={progressBySkill} onSelect={selectSkill} />}
      </div>
      <ChatbotLink />
    </div>;
};

export default ContentPage;
