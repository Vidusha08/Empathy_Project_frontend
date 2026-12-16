import assert from "node:assert/strict";
import test from "node:test";
import {
  buildIncompleteObjectiveGuidance,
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
