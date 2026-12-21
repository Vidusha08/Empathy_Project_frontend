import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  buildIncompleteObjectiveGuidance,
  buildNextObjectivePreviewMessage,
  buildNextObjectivePreviewQuestions,
  buildObjectiveStartFallbackMessage,
  buildObjectiveStartPrompt,
  resolveNextObjectivePreview,
  findNextObjective,
  validateNextObjectiveResponse,
} from "../utils/nextObjective.js";

test("completing activity_03_01 with missing quiz keeps obj_03_01 incomplete and guides to quiz", () => {
  const objective = {
    objective_id: "obj_03_01",
    objective_title: "Define emotional awareness and distinguish between beneficial and harmful mental states.",
    items: [
      { item_id: "activity_03_01", type: "activity", title: "Mindful Emotion Check-In" },
      { item_id: "quiz_03_01", type: "quiz", title: "Emotional Awareness Check" },
    ],
  };
  const objectiveProgress = {
    objective_id: "obj_03_01",
    completed: false,
    activity_completed: true,
    quiz_completed: false,
    completed_item_ids: ["activity_03_01"],
    missing_completion_conditions: ["quiz"],
  };

  const guidance = buildIncompleteObjectiveGuidance({
    objective,
    objectiveProgress,
    feedback: "Your saved progress has been updated.",
  });

  assert.equal(guidance.objectiveCompleted, false);
  assert.equal(guidance.quizMissing, true);
  assert.equal(guidance.activity, null);
  assert.match(guidance.content, /is not complete yet/i);
  assert.match(guidance.content, /Emotional Awareness Check/i);
});

test("when obj_03_01 is completed, findNextObjective advances to obj_03_05 and validateNextObjectiveResponse accepts matching obj_03_05", () => {
  const skill03 = {
    skill_id: "skill_03",
    currentObjective: { id: "obj_03_01" },
    objectives: [
      { objective_id: "obj_03_01", title: "Define emotional awareness" },
      { objective_id: "obj_03_05", title: "Explain the importance of emotional awareness." },
    ],
  };
  const progress = {
    completed_objective_ids: ["obj_03_01"],
  };

  const next = findNextObjective(skill03, progress, []);
  assert.equal(next.objective.objective_id, "obj_03_05");

  const validResponse = {
    learning_context: {
      skill: { id: "skill_03", title: "Skill 3: Emotional Awareness" },
      learning_objective: {
        id: "obj_03_05",
        objective_id: "obj_03_05",
        title: "Explain the importance of emotional awareness.",
      },
    },
  };
  const validated = validateNextObjectiveResponse(validResponse, "obj_03_05");
  assert.equal(validated.objective_id, "obj_03_05");
});

test("validateNextObjectiveResponse still throws when backend returns mismatched objective", () => {
  const mismatchedResponse = {
    learning_context: {
      learning_objective: { id: "obj_03_01", objective_id: "obj_03_01" },
    },
  };
  assert.throws(
    () => validateNextObjectiveResponse(mismatchedResponse, "obj_03_05"),
    /did not match the next incomplete objective/i,
  );
});

test("buildNextObjectivePreviewMessage returns an Up Next card that does not auto-start", () => {
  const objective = {
    objective_id: "obj_03_05",
    title: "Explain the importance of emotional awareness.",
    items: [
      { item_id: "lesson_03_05", type: "lesson", title: "Why Emotions Matter" },
      { item_id: "quiz_03_05", type: "quiz", title: "Emotional Awareness Quiz" },
    ],
  };
  const skill = { id: "skill_03", title: "Skill 3: Emotional Awareness" };

  const preview = buildNextObjectivePreviewMessage({ objective, skill, feedback: "Correct!" });

  assert.equal(preview.flowAction, "objective");
  assert.equal(preview.nextObjective, objective);
  assert.equal(preview.skill, skill);
  assert.match(preview.content, /^Correct! /);
  assert.deepEqual(preview.previewQuestions, [
    'What will I learn in "Explain the importance of emotional awareness"?',
    'What is "Why Emotions Matter" about?',
    'Why is "Explain the importance of emotional awareness" important for empathy?',
  ]);
});

test("buildNextObjectivePreviewQuestions prefers questions the objective provides and dedupes", () => {
  const questions = buildNextObjectivePreviewQuestions({
    title: "Active listening",
    suggested_questions: ["What is active listening?", "what is active listening?", "  "],
  });
  assert.equal(questions[0], "What is active listening?");
  assert.equal(questions.length, 3);
  assert.equal(new Set(questions.map((q) => q.toLowerCase())).size, 3);
});

test("buildNextObjectivePreviewQuestions returns nothing for an objective without a title or questions", () => {
  assert.deepEqual(buildNextObjectivePreviewQuestions({ objective_id: "obj_x" }), []);
  assert.deepEqual(buildNextObjectivePreviewQuestions(null), []);
});

const obj0305 = {
  objective_id: "obj_03_05",
  title: "Explain the importance of emotional awareness.",
  content: "Approved content for obj_03_05.",
};

test("resolveNextObjectivePreview returns null after the final objective (no next objective)", () => {
  const skill = {
    skill_id: "skill_08",
    currentObjective: { id: "obj_08_05" },
    objectives: [{ objective_id: "obj_08_04" }, { objective_id: "obj_08_05" }],
  };
  const next = findNextObjective(skill, { completed_objective_ids: ["obj_08_04", "obj_08_05"] }, []);
  assert.equal(next, null);
  assert.equal(
    resolveNextObjectivePreview({ recommendation: { objectiveCompleted: true, ...next }, completedObjectiveId: "obj_08_05" }),
    null,
  );
});

test("resolveNextObjectivePreview rejects a recommendation without id/title or pointing at the completed objective", () => {
  assert.equal(resolveNextObjectivePreview({ recommendation: { objective: { title: "No id" } } }), null);
  assert.equal(resolveNextObjectivePreview({ recommendation: { objective: { objective_id: "obj_x" } } }), null);
  assert.equal(
    resolveNextObjectivePreview({ recommendation: { objective: obj0305 }, completedObjectiveId: "obj_03_05" }),
    null,
  );
  const preview = resolveNextObjectivePreview({
    recommendation: { objective: obj0305, skill: { id: "skill_03" } },
    completedObjectiveId: "obj_03_01",
  });
  assert.equal(preview.flowAction, "objective");
  assert.equal(preview.nextObjective.objective_id, "obj_03_05");
});

test("buildObjectiveStartPrompt matches the phrasing the backend planner resolves to obj_03_05", () => {
  assert.equal(
    buildObjectiveStartPrompt(obj0305),
    "I'd like to learn about Explain the importance of emotional awareness.",
  );
  assert.equal(buildObjectiveStartPrompt({}), "");
});

test("a mismatched backend objective falls back to the chosen objective's approved content", () => {
  assert.throws(
    () => validateNextObjectiveResponse({ learning_context: { learning_objective: { id: "obj_03_01" } } }, "obj_03_05"),
    /did not match/i,
  );
  const fallback = buildObjectiveStartFallbackMessage(obj0305);
  assert.equal(fallback.learningObjective, obj0305);
  assert.match(fallback.content, /Your next incomplete objective is "Explain the importance of emotional awareness\."/);
  assert.equal(fallback.step.type, "objective");
  assert.equal(fallback.step.content, "Approved content for obj_03_05.");
});

test("ChatPage wires Explore next objective through validated handleSend and closes the card only on success", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const recommend = source.slice(source.indexOf("const recommendNextObjective"), source.indexOf("const handleSend"));
  assert.doesNotMatch(recommend, /sendMessage\(/, "next objective must not auto-start");
  assert.match(recommend, /resolveNextObjectivePreview\(/);
  assert.match(source, /validateNextObjectiveResponse\(res, idOf\(expectedObjective\)\)/);
  const branch = source.slice(source.indexOf('if (action === "objective")'));
  assert.match(branch.slice(0, 1200), /expectedObjective: nextObjective/);
  assert.match(branch.slice(0, 1200), /if \(res\) \{[\s\S]*markMessageHandled\(sourceMessage\.id\)/);
});

test("ChatPage triggers recommendNextObjective when activity or assessment completes the objective", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const flowBlock = source.slice(source.indexOf("const handleFlowMessage"));
  assert.match(
    flowBlock,
    /lastCompletionResponse\?\.objective_completed === true[\s\S]*recommendNextObjective\(sourceMessage, null\)/,
    "Activity completion that finishes an objective must trigger recommendNextObjective",
  );

  const sendBlock = source.slice(source.indexOf("const handleSend"), source.indexOf("const handleFlowMessage"));
  assert.match(
    sendBlock,
    /res\.assessment\?\.verified === true && res\.assessment\?\.objective_completed === true[\s\S]*recommendNextObjective\(/,
    "Verified Quick Check that finishes an objective must trigger recommendNextObjective",
  );
});

test("incomplete objective with missing required activity builds activity guidance without Up Next card", () => {
  const objective = {
    objective_id: "obj_01_03",
    title: "Resilient Zone",
    items: [
      { item_id: "activity_01_03", type: "activity", title: "Resilient Zone Check" },
    ],
  };
  const objectiveProgress = {
    objective_id: "obj_01_03",
    completed: false,
    activity_completed: false,
    quiz_completed: true,
    missing_required_item_ids: ["activity_01_03"],
    missing_completion_conditions: ["activity"],
  };

  const guidance = buildIncompleteObjectiveGuidance({
    objective,
    objectiveProgress,
    feedback: "Your saved progress has been updated.",
  });
  assert.equal(guidance.objectiveCompleted, false);
  assert.equal(guidance.requiredActivity.progress_item_id, "activity_01_03");
  assert.match(guidance.content, /Resilient Zone Check/);
});

test("ChatPage triggers recommendNextObjective and clears flow storage when resolveStep3Entry returns complete", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const step3Start = source.indexOf('if (nextAction === "activity")');
  const step3Block = source.slice(step3Start, step3Start + 1400);
  assert.match(
    step3Block,
    /if \(entry\.kind === "complete"\) \{[\s\S]*sessionStorage\.removeItem\(`empathy_chat_flow_\$\{conversationId\}`\)[\s\S]*recommendNextObjective\(/,
    "resolveStep3Entry returning complete must clear stale flow storage and trigger recommendNextObjective",
  );
  assert.match(
    step3Block,
    /if \(hasObjectiveContext\)[\s\S]*recommendNextObjective\([\s\S]*addMessage\(/,
    "Safe fallback must remain when skill/objective metadata is missing",
  );
});

test("completed objective produces Up Next card while missing quiz still guides to quiz", () => {
  const skill04 = {
    skill_id: "skill_04",
    currentObjective: { id: "obj_04_01" },
    objectives: [
      { objective_id: "obj_04_01", title: "Define self-compassion" },
      {
        objective_id: "obj_04_02",
        title: "Identify the different thinking traps and how they impact well-being.",
        items: [{ item_id: "activity_04_02_spot_thinking_trap", type: "activity", title: "Spot the Thinking Trap" }],
      },
    ],
  };
  const next = findNextObjective(skill04, { completed_objective_ids: ["obj_04_01"] }, []);
  const preview = resolveNextObjectivePreview({
    recommendation: { objectiveCompleted: true, ...next },
    completedObjectiveId: "obj_04_01",
    feedback: "You've already completed the personal practice and activities for this objective.",
  });
  assert.equal(preview.flowAction, "objective");
  assert.equal(preview.nextObjective.objective_id, "obj_04_02");
  assert.ok(preview.previewQuestions.length > 0);

  const missingQuizGuidance = buildIncompleteObjectiveGuidance({
    objective: {
      objective_id: "obj_04_01",
      title: "Define self-compassion",
      items: [{ item_id: "quiz_04_01", type: "quiz", title: "Self-Compassion Check" }],
    },
    objectiveProgress: {
      objective_id: "obj_04_01",
      completed: false,
      activity_completed: true,
      quiz_completed: false,
      missing_completion_conditions: ["quiz"],
    },
  });
  assert.equal(missingQuizGuidance.objectiveCompleted, false);
  assert.equal(missingQuizGuidance.quizMissing, true);
  assert.match(missingQuizGuidance.content, /Self-Compassion Check/i);
});
