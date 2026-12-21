import assert from "node:assert/strict";
import test from "node:test";
import {
  detectActivityRendererType,
  getGuidedPracticeValidation,
  isActivityDataComplete,
  resolveContentActivityFromSkill,
} from "../utils/embeddedActivityMeta.js";

const SAMPLE_SKILL_DETAIL = {
  skill_id: "skill_08",
  title: "Compassion in Action",
  objectives: [
    {
      objective_id: "obj_08_01",
      title: "Kind and Firm",
      videos: [
        {
          video_id: "video_08_01",
          title: "Kind and Firm Video",
          url: "https://example.com/kind-and-firm.mp4",
          type: "video",
        },
      ],
      activities: [
        {
          activity_id: "Video-Based_Activity_08_03",
          title: "Multiple Choice Questions",
          type: "activity",
          scenarios: [
            {
              id: "s1",
              scenario: "A classmate is upset.",
              options: [
                { id: "A", text: "Ignore them" },
                { id: "B", text: "Listen kindly" },
              ],
              best_answer: "B",
            },
          ],
        },
      ],
      reflection: {
        item_id: "reflection_08_01",
        title: "Personal Reflection",
        question: "How can you be both kind and firm?",
        type: "reflection",
      },
    },
  ],
  final_quiz: {
    quiz_id: "quiz_08_final",
    title: "Skill 8 Final Quiz",
    type: "quiz",
    passing_score: 90,
    questions: [
      {
        question_id: "q1",
        question: "What does kind and firm mean?",
        options: ["Option 1", "Option 2"],
      },
    ],
  },
};

test("resolveContentActivityFromSkill dynamically resolves video, interactive activity, reflection, and quiz by skill/objective/activity ID", () => {
  const video = resolveContentActivityFromSkill({
    skillDetail: SAMPLE_SKILL_DETAIL,
    skillId: "skill_08",
    objectiveId: "obj_08_01",
    activityId: "video_08_01",
    itemType: "video",
  });
  assert.equal(video.id, "video_08_01");
  assert.equal(video.objective_id, "obj_08_01");
  assert.equal(detectActivityRendererType(video), "video");
  assert.equal(isActivityDataComplete(video), true);

  const interactive = resolveContentActivityFromSkill({
    skillDetail: SAMPLE_SKILL_DETAIL,
    skillId: "skill_08",
    objectiveId: "obj_08_01",
    activityId: "Video-Based_Activity_08_03",
    itemType: "activity",
  });
  assert.equal(interactive.id, "Video-Based_Activity_08_03");
  assert.equal(detectActivityRendererType(interactive), "scenario_choice");
  assert.equal(isActivityDataComplete(interactive), true);

  const reflection = resolveContentActivityFromSkill({
    skillDetail: SAMPLE_SKILL_DETAIL,
    skillId: "skill_08",
    objectiveId: "obj_08_01",
    activityId: "reflection_08_01",
    itemType: "reflection",
  });
  assert.equal(reflection.id, "reflection_08_01");
  assert.equal(detectActivityRendererType(reflection), "reflection_text");
  assert.equal(isActivityDataComplete(reflection), true);

  const quiz = resolveContentActivityFromSkill({
    skillDetail: SAMPLE_SKILL_DETAIL,
    skillId: "skill_08",
    activityId: "quiz_08_final",
    itemType: "quiz",
  });
  assert.equal(quiz.id, "quiz_08_final");
  assert.equal(detectActivityRendererType(quiz), "quiz");
  assert.equal(isActivityDataComplete(quiz), true);
});

test("detectActivityRendererType distinguishes quiz from question-based reflection", () => {
  const reflectionWithQuestions = {
    item_id: "reflection_01_01",
    type: "reflection",
    questions: ["Prompt 1", "Prompt 2"],
  };
  assert.equal(detectActivityRendererType(reflectionWithQuestions), "reflection_text");
  assert.equal(isActivityDataComplete(reflectionWithQuestions), true);

  const quizWithoutQuestions = {
    quiz_id: "quiz_empty",
    type: "quiz",
    questions: [],
  };
  assert.equal(detectActivityRendererType(quizWithoutQuestions), "quiz");
  assert.equal(isActivityDataComplete(quizWithoutQuestions), false);
});

test("getGuidedPracticeValidation enforces required steps and prompts while keeping optional prompts optional", () => {
  const noticeNameReconsider = {
    item_id: "practice_08_notice",
    type: "practice",
    activity_mode: "guided_practice_steps",
    title: "Notice, Name and Reconsider",
    duration: "3 minutes",
    steps: [
      "Step 1: Notice",
      "Step 2: Name",
      "Step 3: Reconsider",
    ],
    prompts: [],
  };

  const initial = getGuidedPracticeValidation(noticeNameReconsider, {}, {});
  assert.equal(initial.canSubmit, false);
  assert.equal(initial.remainingSteps, 3);
  assert.match(initial.guidance, /3 remaining steps/i);

  const partial = getGuidedPracticeValidation(noticeNameReconsider, { 0: true, 1: true }, {});
  assert.equal(partial.canSubmit, false);
  assert.equal(partial.remainingSteps, 1);

  const complete = getGuidedPracticeValidation(noticeNameReconsider, { 0: true, 1: true, 2: true }, {});
  assert.equal(complete.canSubmit, true);
  assert.equal(complete.remainingSteps, 0);

  const withPrompts = {
    item_id: "practice_prompts",
    activity_mode: "guided_practice_steps",
    steps: ["Do step 1"],
    prompts: [
      "Required reflection",
      { prompt: "Extra note", optional: true },
    ],
  };

  const missingReqPrompt = getGuidedPracticeValidation(withPrompts, { 0: true }, { 0: "   " });
  assert.equal(missingReqPrompt.canSubmit, false);
  assert.equal(missingReqPrompt.remainingPrompts, 1);

  const satisfiedWithOptionalEmpty = getGuidedPracticeValidation(withPrompts, { 0: true }, { 0: "Done!" });
  assert.equal(satisfiedWithOptionalEmpty.canSubmit, true);
  assert.equal(satisfiedWithOptionalEmpty.remainingPrompts, 0);
});

import fs from "node:fs";
import { fileURLToPath } from "node:url";

test("all guided_practice_steps activities in content_skills.json map to interactive_html with valid content_path", () => {
  const skillsPath = fileURLToPath(
    new URL("../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json", import.meta.url),
  );
  const raw = JSON.parse(fs.readFileSync(skillsPath, "utf-8"));
  const skills = Array.isArray(raw) ? raw : raw.skills || [];

  const guidedActivities = [];
  for (const skill of skills) {
    for (const obj of skill.objectives || []) {
      for (const act of [...(obj.items || []), ...(obj.learning_items || []), ...(obj.activities || []), ...(obj.grounding_practices || [])]) {
        if (act.activity_mode === "guided_practice_steps") {
          guidedActivities.push(act);
        }
      }
    }
  }

  assert.ok(guidedActivities.length >= 10, `Expected at least 10 guided practice activities, found ${guidedActivities.length}`);

  for (const act of guidedActivities) {
    assert.equal(detectActivityRendererType(act), "interactive_html", `Activity ${act.item_id || act.title} should map to interactive_html`);
    assert.equal(isActivityDataComplete(act), true, `Activity ${act.item_id || act.title} should have complete HTML metadata`);
    assert.match(String(act.content_path || ""), /^\/activities\/skill_\d+\/.*\.html$/);
  }
});
