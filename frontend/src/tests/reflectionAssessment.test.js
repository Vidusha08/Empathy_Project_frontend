import assert from "node:assert/strict";
import test from "node:test";
import { findVerifiedReflectionAssessment } from "../utils/reflectionAssessment.js";

const reflectionText = "I noticed my breathing slow down.";
const assessmentMessage = {
  role: "assistant",
  interactionId: "assessment-interaction-1",
  assessmentSubmissionType: "reflection",
  assessment: {
    verified: true,
    objective_completed: false,
    objective_completion_eligible: false,
    item_id: "activity_01_02",
    objective_id: "obj_01_02",
    metadata: {
      submission_type: "reflection",
      skill_id: "skill_01",
    },
  },
};

test("restores a verified reflection receipt only for the matching activity and answer", () => {
  const messages = [
    { role: "user", content: `Reflection: ${reflectionText}` },
    assessmentMessage,
  ];

  const result = findVerifiedReflectionAssessment(messages, {
    reflectionText,
    itemId: "activity_01_02",
    skillId: "skill_01",
    objectiveId: "obj_01_02",
  });

  assert.equal(result.interactionId, "assessment-interaction-1");
  assert.equal(result.assessment, assessmentMessage.assessment);
});

test("does not restore unverified or mismatched reflection assessments", () => {
  const messages = [
    { role: "user", content: `Reflection: ${reflectionText}` },
    {
      ...assessmentMessage,
      assessment: { ...assessmentMessage.assessment, verified: false },
    },
  ];

  assert.equal(
    findVerifiedReflectionAssessment(messages, {
      reflectionText,
      itemId: "activity_01_02",
      skillId: "skill_01",
      objectiveId: "obj_01_02",
    }),
    null,
  );
  assert.equal(
    findVerifiedReflectionAssessment(
      [{ role: "user", content: "Reflection: a different answer" }, assessmentMessage],
      {
        reflectionText,
        itemId: "activity_01_02",
        skillId: "skill_01",
        objectiveId: "obj_01_02",
      },
    ),
    null,
  );
});
