import assert from "node:assert/strict";
import test from "node:test";
import api from "../utils/axiosInstance.js";
import { sendMessage } from "../api/chatApi.js";

async function withMockedPost(post, run) {
  const originalPost = api.post;
  api.post = post;
  try {
    await run();
  } finally {
    api.post = originalPost;
  }
}

test("sendMessage preserves the tutor response contract and existing frontend aliases", async () => {
  const steps = [
    { type: "direct_answer", content: "A direct answer." },
    { type: "learning_objective", content: "Recognize the concept." },
    {
      type: "activity",
      content: "Try the activity.",
      activity: { id: "activity-1", progress_item_type: "activity" },
    },
    { type: "practice_check", question: "Check?", correct_answer: true },
  ];
  const context = {
    status: "learning_path_selected",
    skill: { id: "skill_01" },
    learning_objective: { id: "obj_01_01" },
    recommended_activity: {
      id: "activity_01_01",
      progress_item_id: "activity_01_01",
      progress_item_type: "activity",
    },
  };
  const rawResponse = {
    answer: "A learning response.",
    response: "A learning response.",
    educational_response: "A learning response.",
    active_agent: "tutor_agent",
    role: "tutor_agent",
    conversation_id: "conv-tutor",
    interaction_id: "int-tutor",
    learning_context: context,
    steps,
    suggested_questions: ["  Try this next?  "],
    action: "continue",
    action_metadata: { stage: "tutoring" },
  };

  await withMockedPost(async () => ({ data: rawResponse }), async () => {
    const result = await sendMessage("Teach me", {
      conversationId: "conv-tutor",
    });

    assert.deepEqual(result.assessment, undefined);
    assert.equal(result.learning_context, context);
    assert.equal(result.steps, steps);
    assert.equal(result.interaction_id, "int-tutor");
    assert.equal(result.interactionId, "int-tutor");
    assert.equal(result.conversation_id, "conv-tutor");
    assert.equal(result.conversationId, "conv-tutor");
    assert.equal(result.active_agent, "tutor_agent");
    assert.equal(result.role, "tutor_agent");
    assert.equal(result.message, "A learning response.");
    assert.equal(result.learningObjective, context.learning_objective);
    assert.equal(result.recommendedActivity, context.recommended_activity);
    assert.equal(result.action, "continue");
    assert.deepEqual(result.action_metadata, { stage: "tutoring" });
    assert.deepEqual(result.steps.map((step) => step.type), [
      "direct_answer",
      "learning_objective",
      "activity",
      "practice_check",
    ]);
    assert.deepEqual(result.suggested_questions, ["Try this next?"]);
  });
});

test("sendMessage preserves the complete AssessmentAgent result without deriving completion", async () => {
  const assessment = {
    verified: true,
    outcome: "correct",
    score: 100,
    feedback: "Correct.",
    objective_completed: false,
    progress_mutation_applied: false,
    objective_completion_eligible: true,
    metadata: { submission_type: "quick_check" },
  };
  const rawResponse = {
    response: "Correct.",
    active_agent: "assessment_agent",
    role: "assessment_agent",
    conversation_id: "conv-assessment",
    interaction_id: "int-assessment",
    assessment,
    learning_context: {
      status: "assessment_evaluated",
      assessment_outcome: "correct",
      skill: { id: "skill_01" },
      learning_objective: { id: "obj_01_01" },
    },
    steps: [],
  };

  await withMockedPost(async () => ({ data: rawResponse }), async () => {
    const result = await sendMessage("True");

    assert.strictEqual(result.assessment, assessment);
    assert.equal(result.active_agent, "assessment_agent");
    assert.equal(result.role, "assessment_agent");
    assert.equal(result.status, "assessment_evaluated");
    assert.equal(result.interaction_id, "int-assessment");
    assert.equal(result.conversation_id, "conv-assessment");
    assert.equal(result.learning_context, rawResponse.learning_context);
    assert.equal(result.steps.length, 0);
    assert.equal(result.assessment.objective_completed, false);
  });
});

test("sendMessage preserves backend-confirmed objective completion and action metadata", async () => {
  const updatedProgress = {
    student_id: "student-1",
    completed_objective_ids: ["obj_01_01"],
  };
  const assessment = {
    verified: true,
    outcome: "correct",
    objective_completed: true,
    progress_mutation_applied: true,
    updated_progress: updatedProgress,
    suggested_next_step: "continue_to_next_objective",
  };
  const rawResponse = {
    response: "Objective completed.",
    active_agent: "assessment_agent",
    action: "objective_completed",
    action_metadata: { objective_id: "obj_01_01" },
    assessment,
    assessment_status: "assessment_evaluated",
    learning_context: { status: "assessment_evaluated" },
  };

  await withMockedPost(async () => ({ data: rawResponse }), async () => {
    const result = await sendMessage("My answer");

    assert.strictEqual(result.assessment, assessment);
    assert.strictEqual(result.assessment.updated_progress, updatedProgress);
    assert.equal(result.assessment.objective_completed, true);
    assert.equal(result.action, "objective_completed");
    assert.deepEqual(result.action_metadata, { objective_id: "obj_01_01" });
    assert.equal(result.status, "assessment_evaluated");
  });
});

test("sendMessage recognizes assessment schema and does not fabricate a missing assessment", async () => {
  const assessment = { verified: false, outcome: "incorrect" };
  const responses = [
    {
      data: {
        response: "Assessment feedback.",
        assessment,
        learning_context: { status: "assessment_evaluated" },
      },
    },
    {
      data: {
        response: "Assessment feedback without assessment details.",
        active_agent: "assessment_agent",
        assessment_status: "assessment_context_missing",
      },
    },
  ];

  await withMockedPost(async () => responses.shift(), async () => {
    const schemaIdentified = await sendMessage("Answer");
    assert.equal(schemaIdentified.active_agent, "assessment_agent");
    assert.strictEqual(schemaIdentified.assessment, assessment);

    const missingAssessment = await sendMessage("Another answer");
    assert.equal(missingAssessment.active_agent, "assessment_agent");
    assert.equal(missingAssessment.status, "assessment_context_missing");
    assert.equal(Object.prototype.hasOwnProperty.call(missingAssessment, "assessment"), false);
  });
});

test("sendMessage keeps general-empathy responses on the non-assessment path", async () => {
  const rawResponse = {
    response: "I'm here to listen.",
    active_agent: "general_empathy_agent",
    role: "general_empathy_agent",
    learning_context: {
      status: "emotional_support",
      skill: null,
      learning_objective: null,
    },
  };

  await withMockedPost(async () => ({ data: rawResponse }), async () => {
    const result = await sendMessage("I feel stressed.");

    assert.equal(result.active_agent, "general_empathy_agent");
    assert.equal(result.role, "general_empathy_agent");
    assert.equal(result.message, "I'm here to listen.");
    assert.equal(result.assessment, undefined);
    assert.deepEqual(result.steps, []);
  });
});

test("sendMessage safely handles a null or missing response body", async () => {
  await withMockedPost(async () => null, async () => {
    const result = await sendMessage("Hello");

    assert.equal(result.message, "");
    assert.deepEqual(result.learning_context, {});
    assert.deepEqual(result.steps, []);
    assert.equal(result.assessment, undefined);
    assert.equal(result.conversationId, "default");
  });
});

test("sendMessage leaves structured SafetyGate HTTP 423 errors intact", async () => {
  const safetyPayload = {
    error: "Account restricted",
    message: "Please review support resources.",
    restriction_active: true,
    screening_required: false,
    counsellor_contacts: [{ name: "Support", contact: "123" }],
    urgent_guidance: "Reach out to a trusted person.",
  };
  const safetyError = {
    response: {
      status: 423,
      data: safetyPayload,
    },
  };

  await withMockedPost(async () => {
    throw safetyError;
  }, async () => {
    await assert.rejects(sendMessage("Message"), (error) => {
      assert.strictEqual(error, safetyError);
      assert.equal(error.response.status, 423);
      assert.strictEqual(error.response.data, safetyPayload);
      return true;
    });
  });
});
