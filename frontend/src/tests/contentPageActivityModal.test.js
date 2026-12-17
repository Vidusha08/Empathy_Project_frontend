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
import path from "node:path";

test("all guided_practice_steps activities in content_skills.json map to guided_practice_steps and validate all steps & prompts dynamically", () => {
  const skillsPath = path.resolve(
    "../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
  );
  const raw = JSON.parse(fs.readFileSync(skillsPath, "utf-8"));
  const skills = Array.isArray(raw) ? raw : raw.skills || [];

  const guidedActivities = [];
  for (const skill of skills) {
    for (const obj of skill.objectives || []) {
      for (const act of [...(obj.items || []), ...(obj.learning_items || []), ...(obj.activities || [])]) {
        if (detectActivityRendererType(act) === "guided_practice_steps") {
          guidedActivities.push(act);
        }
      }
    }
  }

  assert.ok(guidedActivities.length >= 10, `Expected at least 10 guided practice activities, found ${guidedActivities.length}`);

  for (const act of guidedActivities) {
    const steps = Array.isArray(act.steps) ? act.steps : [];
    const prompts = Array.isArray(act.prompts) ? act.prompts : [];
    assert.ok(steps.length > 0, `Activity ${act.item_id || act.title} should have steps`);

    const initVal = getGuidedPracticeValidation(act, {}, {});
    assert.equal(initVal.canSubmit, false, `Activity ${act.title} must not be submittable before checking steps`);
    assert.equal(initVal.remainingSteps, steps.length);

    const allChecked = Object.fromEntries(steps.map((_, idx) => [idx, true]));
    const allAnswered = Object.fromEntries(prompts.map((_, idx) => [idx, "Sample reflection"]));
    const doneVal = getGuidedPracticeValidation(act, allChecked, allAnswered);
    assert.equal(doneVal.canSubmit, true, `Activity ${act.title} should be submittable when all steps & prompts are completed`);
    assert.equal(doneVal.remainingSteps, 0);
    assert.equal(doneVal.remainingPrompts, 0);
  }
});

test("all reflections across all skills resolve skill_title, objective_title, and ActivityRunner avoids duplicating questions", () => {
  const skillsPath = path.resolve(
    "../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
  );
  const raw = JSON.parse(fs.readFileSync(skillsPath, "utf-8"));
  const skills = Array.isArray(raw) ? raw : raw.skills || [];

  let checkedCount = 0;
  for (const skill of skills) {
    for (const obj of skill.objectives || []) {
      if (!obj.reflection) continue;
      const resolved = resolveContentActivityFromSkill({
        skillDetail: skill,
        skillId: skill.skill_id,
        objectiveId: obj.objective_id,
        activityId: obj.reflection.item_id,
        itemType: "reflection",
      });
      assert.ok(resolved, `Expected reflection ${obj.reflection.item_id} to resolve`);
      assert.equal(resolved.skill_title, skill.skill_title || skill.title);
      assert.equal(resolved.objective_title, obj.objective_title || obj.title);
      assert.equal(detectActivityRendererType(resolved), "reflection_text");
      checkedCount += 1;
    }
  }
  assert.ok(checkedCount >= 30, `Expected at least 30 reflections across all skills, found ${checkedCount}`);

  const runnerSrc = fs.readFileSync(path.resolve("src/components/content/ActivityRunner.jsx"), "utf-8");
  assert.doesNotMatch(
    runnerSrc,
    /const instructions = activity\?\.instructions \|\| activity\?\.content \|\| activity\?\.description \|\| activity\?\.question/,
  );
  assert.match(runnerSrc, /reflectionSkillTitle/);
  assert.match(runnerSrc, /reflectionObjectiveTitle/);
  assert.match(runnerSrc, /reflectionQuestionsList/);
});
