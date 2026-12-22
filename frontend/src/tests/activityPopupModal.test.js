import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  canSubmitActivityModal,
  detectActivityRendererType,
  getActivityButtonState,
  getActivityFeedback,
  isActivityDataComplete,
  isScenarioChoiceActivity,
  resolveModalActivity,
} from "../utils/embeddedActivityMeta.js";
import { findActiveQuickCheckMessage } from "../utils/quickCheck.js";

const APPROVED_ACTIVITY_01_02 = {
  id: "activity_01_02",
  progress_item_id: "activity_01_02",
  progress_item_type: "activity",
  progress_objective_id: "obj_01_02",
  title: "What Would You Do?",
  type: "activity",
  interaction_type: "practical",
  duration: "5 minutes",
  instructions: "Read the situation and choose the response that shows the most empathy.",
  scenario: "Your friend is sitting alone and looks upset. When you ask if everything is okay, they say, 'I don't want to talk about it.'",
  options: [
    { id: "A", text: "You should tell me what's wrong." },
    { id: "B", text: "Okay. If you ever feel like talking, I'm here for you." },
    { id: "C", text: "You shouldn't be upset about it." },
  ],
  feedback: {
    correct: "Good choice! You respected your friend's feelings and gave them space while showing that you are available to support them.",
    A: "Not quite. Asking someone to explain themselves can make them feel pressured. Try giving them space while letting them know you are available.",
    C: "Not quite. Telling someone how they should feel can dismiss their emotions. Try acknowledging their feelings instead.",
  },
};

function createActivityModalHarness({
  completeItemFn,
  sendMessageFn = async (answer) => ({
    assessment: {
      outcome: answer === "False" ? "correct" : "incorrect",
      suggested_next_step: answer === "False" ? "continue_to_next_objective" : "retry",
    },
  }),
}) {
  const activityMessage = {
    id: "msg-act-1",
    role: "assistant",
    content: "Great. Let's continue with the approved activity.",
    skill: { id: "skill_01" },
    learningObjective: { id: "obj_01_02", objective_id: "obj_01_02", title: "Resilient Zone" },
    recommendedActivity: APPROVED_ACTIVITY_01_02,
    progressItemId: "activity_01_02",
    progressObjectiveId: "obj_01_02",
    progressItemType: "activity",
    flowAction: "activity",
    flowIndex: 2,
    step: {
      step: 3,
      type: "activity",
      content: "Read the situation and choose the response that shows the most empathy.",
      activity: APPROVED_ACTIVITY_01_02,
    },
    learningSteps: [
      { step: 1, type: "direct_answer", content: "Direct answer" },
      { step: 2, type: "learning_objective", content: "Resilient Zone explanation" },
      {
        step: 3,
        type: "activity",
        content: "Read the situation and choose the response that shows the most empathy.",
        activity: APPROVED_ACTIVITY_01_02,
      },
      {
        step: 4,
        type: "practice_check",
        question_type: "true_false",
        question: "True or false: Leaving the resilient zone is unnatural.",
        correct_answer: false,
      },
    ],
    flowHandled: false,
  };

  const state = {
    messages: [activityMessage],
    activeActivityMessage: null,
    activityModalError: "",
    inFlight: new Set(),
    completeItemCalls: [],
    completeItemAttempts: [],
    assessmentCalls: [],
    submissionOrder: [],
    pendingReflectionCompletions: new Map(),
  };

  function openModal(msg) {
    state.activityModalError = "";
    state.activeActivityMessage = msg;
  }

  function closeModal() {
    state.activityModalError = "";
    state.activeActivityMessage = null;
  }

  async function submitActivity(text, options = {}) {
    const sourceMessage = state.activeActivityMessage;
    if (!sourceMessage || sourceMessage.flowHandled || state.inFlight.has(sourceMessage.id)) {
      return false;
    }
    state.inFlight.add(sourceMessage.id);
    try {
      const reflectionText = options.activityReflectionText;
      if (typeof reflectionText === "string" && reflectionText.trim()) {
        const reflectionQuestion = `Reflection: ${reflectionText.trim()}`;
        let verifiedReflection = state.pendingReflectionCompletions.get(sourceMessage.id);
        if (!verifiedReflection) {
          const assessmentResponse = await sendMessageFn(reflectionQuestion);
          state.assessmentCalls.push(reflectionQuestion);
          state.submissionOrder.push("assessment");
          if (
            assessmentResponse?.assessment?.verified !== true
            || assessmentResponse?.assessment?.objective_completed !== false
            || assessmentResponse?.assessment?.objective_completion_eligible !== false
            || typeof assessmentResponse?.interactionId !== "string"
          ) return false;
          verifiedReflection = {
            interactionId: assessmentResponse.interactionId,
            reflectionText: reflectionText.trim(),
          };
          state.pendingReflectionCompletions.set(sourceMessage.id, verifiedReflection);
          state.messages.push({
            role: "assistant",
            content: assessmentResponse.response || "",
            assessment: assessmentResponse.assessment,
            interactionId: assessmentResponse.interactionId,
          });
        }
        state.completeItemAttempts.push({
          assessmentInteractionId: verifiedReflection.interactionId,
          reflectionText: verifiedReflection.reflectionText,
        });
        await completeItemFn(
          sourceMessage.skill.id,
          sourceMessage.progressItemId,
          sourceMessage.progressItemType,
          "chatbot",
          undefined,
          {
            reflection_text: verifiedReflection.reflectionText,
            assessment_interaction_id: verifiedReflection.interactionId,
          },
        );
        state.submissionOrder.push("item-completion");
        state.pendingReflectionCompletions.delete(sourceMessage.id);
      } else {
        await completeItemFn(
          sourceMessage.skill.id,
          sourceMessage.progressItemId,
          sourceMessage.progressItemType,
          "chatbot",
        );
        state.submissionOrder.push("item-completion");
      }
      state.completeItemCalls.push({
        skillId: sourceMessage.skill.id,
        itemId: sourceMessage.progressItemId,
        itemType: sourceMessage.progressItemType,
      });
      sourceMessage.flowHandled = true;
      state.messages.push({ id: `user-${state.messages.length}`, role: "user", content: text });
      const nextStep = sourceMessage.learningSteps[sourceMessage.flowIndex + 1];
      state.messages.push({
        id: `qc-${state.messages.length}`,
        role: "assistant",
        content: "Thanks for trying the first step. Let's check one idea from what we explored.",
        skill: sourceMessage.skill,
        learningObjective: sourceMessage.learningObjective,
        step: nextStep,
        flowAction: "practice",
        flowIndex: sourceMessage.flowIndex + 1,
        learningSteps: sourceMessage.learningSteps,
        flowHandled: false,
      });
      return true;
    } catch (error) {
      state.activityModalError = error.message || "I could not save your learning progress yet.";
      return false;
    } finally {
      state.inFlight.delete(sourceMessage.id);
    }
  }

  async function answerQuickCheck(answerText) {
    const qcMsg = findActiveQuickCheckMessage(state.messages);
    if (!qcMsg) return;
    state.messages.push({ id: `user-${state.messages.length}`, role: "user", content: answerText });
    const response = await sendMessageFn(answerText);
    state.assessmentCalls.push(answerText);
    qcMsg.flowHandled = true;
    if (response.assessment?.suggested_next_step === "retry") {
      state.messages.push({
        id: `qc-retry-${state.messages.length}`,
        role: "assistant",
        content: response.response || "Not quite. Let's explain the idea another way.",
        assessment: response.assessment,
        skill: qcMsg.skill,
        learningObjective: qcMsg.learningObjective,
        step: qcMsg.step,
        flowAction: "practice",
        flowIndex: qcMsg.flowIndex,
        learningSteps: qcMsg.learningSteps,
        flowHandled: false,
      });
    } else {
      state.messages.push({
        id: `assessment-${state.messages.length}`,
        role: "assistant",
        content: response.response || "Assessment complete.",
        assessment: response.assessment,
      });
    }
  }

  return { state, openModal, closeModal, submitActivity, answerQuickCheck };
}

test("approved activity payload preserves scenario, instructions, options, and feedback without best_answer", () => {
  assert.equal("best_answer" in APPROVED_ACTIVITY_01_02, false);
  assert.match(APPROVED_ACTIVITY_01_02.scenario, /Your friend is sitting alone/);
  assert.match(APPROVED_ACTIVITY_01_02.instructions, /choose the response/);
  assert.equal(APPROVED_ACTIVITY_01_02.options.length, 3);
  assert.match(getActivityFeedback(APPROVED_ACTIVITY_01_02, "B"), /Good choice!/);
  assert.match(getActivityFeedback(APPROVED_ACTIVITY_01_02, "A"), /Not quite\./);
});

test("closing the activity modal does not complete the activity", () => {
  const { state, openModal, closeModal } = createActivityModalHarness({
    completeItemFn: async () => ({ ok: true }),
  });

  openModal(state.messages[0]);
  assert.equal(state.activeActivityMessage.id, "msg-act-1");

  closeModal();
  assert.equal(state.activeActivityMessage, null);
  assert.equal(state.messages[0].flowHandled, false);
  assert.equal(state.completeItemCalls.length, 0);
});

test("successful activity submission records completion once and keeps True/False Quick Check active", async () => {
  const { state, openModal, closeModal, submitActivity, answerQuickCheck } = createActivityModalHarness({
    completeItemFn: async () => ({ ok: true }),
  });

  openModal(state.messages[0]);
  const ok = await submitActivity('Option B: "Okay. If you ever feel like talking, I\'m here for you."', {
    activitySubmission: true,
    activityConfirmation: true,
    selectedOption: "B",
  });
  assert.equal(ok, true);
  assert.equal(state.completeItemCalls.length, 1);
  assert.equal(state.messages[0].flowHandled, true);

  // Duplicate submission is ignored
  const dup = await submitActivity('Option B: "Okay..."', {
    activitySubmission: true,
    activityConfirmation: true,
    selectedOption: "B",
  });
  assert.equal(dup, false);
  assert.equal(state.completeItemCalls.length, 1);

  closeModal();

  await answerQuickCheck("True");
  assert.deepEqual(state.assessmentCalls, ["True"]);
  assert.equal(findActiveQuickCheckMessage(state.messages)?.id, "qc-retry-4");
});

test("activity-modal reflection is assessed before validated item completion", async () => {
  const { state, openModal, submitActivity } = createActivityModalHarness({
    sendMessageFn: async (question) => ({
      response: "Reflection received.",
      interactionId: "assessment-1",
      assessment: {
        verified: true,
        outcome: "reflective_acknowledged",
        objective_completion_eligible: false,
        objective_completed: false,
      },
      question,
    }),
    completeItemFn: async () => ({ ok: true }),
  });

  openModal(state.messages[0]);
  const ok = await submitActivity("I noticed tension in my shoulders.", {
    activitySubmission: true,
    activityConfirmation: true,
    activityReflectionText: "I noticed tension in my shoulders.",
  });

  assert.equal(ok, true);
  assert.deepEqual(state.assessmentCalls, [
    "Reflection: I noticed tension in my shoulders.",
  ]);
  assert.deepEqual(state.submissionOrder, ["assessment", "item-completion"]);
  assert.equal(state.completeItemCalls.length, 1);
  assert.equal(state.completeItemAttempts[0].assessmentInteractionId, "assessment-1");
  assert.equal(state.messages[0].flowHandled, true);
});

test("verified reflection assessment is reused after progress API failure", async () => {
  let completionAttempts = 0;
  const { state, openModal, submitActivity } = createActivityModalHarness({
    sendMessageFn: async () => ({
      interactionId: "assessment-retry-1",
      assessment: {
        verified: true,
        objective_completed: false,
        objective_completion_eligible: false,
        outcome: "reflective_acknowledged",
      },
    }),
    completeItemFn: async () => {
      completionAttempts += 1;
      if (completionAttempts === 1) throw new Error("temporary progress API failure");
      return { ok: true };
    },
  });

  openModal(state.messages[0]);
  const submission = {
    activitySubmission: true,
    activityConfirmation: true,
    activityReflectionText: "I noticed tension in my shoulders.",
  };
  assert.equal(await submitActivity("I noticed tension in my shoulders.", submission), false);
  assert.equal(state.pendingReflectionCompletions.size, 1);

  assert.equal(await submitActivity("I noticed tension in my shoulders.", submission), true);
  assert.equal(state.assessmentCalls.length, 1);
  assert.equal(state.completeItemAttempts.length, 2);
  assert.deepEqual(state.completeItemAttempts[0], state.completeItemAttempts[1]);
  assert.equal(state.pendingReflectionCompletions.size, 0);
});

test("unverified activity-modal reflection does not complete the item", async () => {
  const { state, openModal, submitActivity } = createActivityModalHarness({
    sendMessageFn: async () => ({
      response: "Please add more detail.",
      assessment: { verified: false, outcome: "incorrect" },
    }),
    completeItemFn: async () => ({ ok: true }),
  });

  openModal(state.messages[0]);
  const ok = await submitActivity("I felt tense.", {
    activitySubmission: true,
    activityReflectionText: "I felt tense.",
  });

  assert.equal(ok, false);
  assert.equal(state.assessmentCalls.length, 1);
  assert.equal(state.completeItemCalls.length, 0);
  assert.equal(state.messages[0].flowHandled, false);
});

test("failed activity submission shows error and does not mark activity complete", async () => {
  const { state, openModal, submitActivity } = createActivityModalHarness({
    completeItemFn: async () => {
      throw new Error("Could not save progress");
    },
  });

  openModal(state.messages[0]);
  const ok = await submitActivity("Option A", {
    activitySubmission: true,
    activityConfirmation: true,
    selectedOption: "A",
  });

  assert.equal(ok, false);
  assert.equal(state.messages[0].flowHandled, false);
  assert.equal(state.completeItemCalls.length, 0);
  assert.equal(state.activityModalError, "Could not save progress");
  assert.equal(findActiveQuickCheckMessage(state.messages), null);
});

test("resolveModalActivity merges recommendedActivity and step.activity and strips best_answer", () => {
  const merged = resolveModalActivity({
    recommendedActivity: { ...APPROVED_ACTIVITY_01_02, best_answer: "B" },
    step: {
      type: "activity",
      activity: {
        id: "activity_01_02",
        title: "What Would You Do?",
        type: "activity",
        interaction_type: "practical",
      },
    },
  });

  assert.equal("best_answer" in merged, false);
  assert.equal(merged.scenario, APPROVED_ACTIVITY_01_02.scenario);
  assert.equal(merged.options.length, 3);
  assert.equal(isActivityDataComplete(merged), true);
});

test("Submit Activity is disabled before required interaction and enabled after valid selection", () => {
  assert.equal(
    canSubmitActivityModal(APPROVED_ACTIVITY_01_02, { selectedOption: null }),
    false,
  );
  assert.equal(
    canSubmitActivityModal(APPROVED_ACTIVITY_01_02, { selectedOption: "INVALID" }),
    false,
  );
  assert.equal(
    canSubmitActivityModal(APPROVED_ACTIVITY_01_02, { selectedOption: "B" }),
    true,
  );
  assert.equal(
    canSubmitActivityModal(
      { id: "act_ref", type: "reflection", interaction_type: "reflective", instructions: "Reflect." },
      { reflectionText: "   " },
    ),
    false,
  );
  assert.equal(
    canSubmitActivityModal(
      { id: "act_ref", type: "reflection", interaction_type: "reflective", instructions: "Reflect." },
      { reflectionText: "I noticed my shoulders were tense." },
    ),
    true,
  );
});

test("missing activity scenario or options marks data incomplete and blocks submission", () => {
  const incompleteActivity = {
    id: "activity_01_02",
    skill_id: "skill_01",
    title: "What Would You Do?",
    type: "activity",
    content: "Read the situation and choose the response that shows the most empathy.",
    interaction_type: "practical",
  };

  assert.equal(isScenarioChoiceActivity(incompleteActivity), true);
  assert.equal(isActivityDataComplete(incompleteActivity), false);
  assert.equal(
    canSubmitActivityModal(incompleteActivity, { selectedOption: "B", practiceConfirmed: true }),
    false,
  );
});

test("activity_01_02 with skill_id and approved options A/B/C requires option selection and never shows generic checkbox", () => {
  const runtimeActivity = {
    ...APPROVED_ACTIVITY_01_02,
    skill_id: "skill_01",
    objective_id: "obj_01_02",
  };

  assert.equal(isScenarioChoiceActivity(runtimeActivity), true);
  assert.equal(isActivityDataComplete(runtimeActivity), true);
  assert.equal(runtimeActivity.options.map((o) => o.id).join(","), "A,B,C");
  assert.match(runtimeActivity.scenario, /Your friend is sitting alone and looks upset/);
  assert.equal(canSubmitActivityModal(runtimeActivity, { selectedOption: null, practiceConfirmed: true }), false);
  assert.equal(canSubmitActivityModal(runtimeActivity, { selectedOption: "A" }), true);
  assert.equal(canSubmitActivityModal(runtimeActivity, { selectedOption: "B" }), true);
  assert.equal(canSubmitActivityModal(runtimeActivity, { selectedOption: "C" }), true);
});

test("universal activity type detection maps all 8 skills activities to their correct renderers", () => {
  assert.equal(
    detectActivityRendererType({
      id: "activity_01_05_viva_bodymap",
      activity_mode: "body_map_sensation",
      body_parts: ["Hands"],
      sensations: ["Racing pulse"],
    }),
    "body_map_sensation",
  );
  assert.equal(detectActivityRendererType(APPROVED_ACTIVITY_01_02), "scenario_choice");
  assert.equal(
    detectActivityRendererType({
      id: "activity_01_03_baskets",
      activity_mode: "multi_bucket_drag_drop",
      buckets: ["Basket 1", "Basket 2"],
      items: [{ id: "b1", text: "Slow exhale breathing" }],
      self_categorize: true,
    }),
    "multi_bucket_drag_drop",
  );
  assert.equal(
    detectActivityRendererType({
      id: "activity_01_04",
      activity_mode: "guided_practice_steps",
      steps: ["Step 1"],
      prompts: ["Prompt 1"],
    }),
    "guided_practice_steps",
  );
  assert.equal(
    detectActivityRendererType({
      id: "activity_02_01",
      activity_mode: "structured_prompts",
      prompts: ["Prompt 1"],
    }),
    "structured_prompts",
  );
  assert.equal(
    detectActivityRendererType({
      id: "activity_02_04_late_assignment",
      activity_mode: "interactive_dialogue",
      dialogue_lines: [{ speaker: "Dilan", text: "Hi" }],
      prompts: ["Reflect"],
    }),
    "interactive_dialogue",
  );
  assert.equal(
    detectActivityRendererType({
      id: "Activity_08_02",
      components: ["Noticing suffering"],
      statements: [{ id: "s1", text: "Statement", correct_component: "Noticing suffering" }],
    }),
    "compassion_drag_drop",
  );
  assert.equal(
    detectActivityRendererType({
      id: "Video-Based_Activity_08_03",
      question: "What does this show?",
      options: [{ id: "A", text: "Option A" }],
    }),
    "scenario_choice",
  );
  assert.equal(
    detectActivityRendererType({
      id: "reflection_02_01",
      type: "reflection",
      interaction_type: "reflective",
      instructions: "Reflect on this.",
    }),
    "reflection_text",
  );
});

test("activity button transitions Not Started -> Resume -> Review and reopening does not duplicate completion", async () => {
  const started = new Set();
  const msg = { id: "msg-1", flowHandled: false };

  assert.deepEqual(getActivityButtonState(msg, started), {
    label: "Start",
    status: "not_started",
  });

  started.add("msg-1");
  assert.deepEqual(getActivityButtonState(msg, started), {
    label: "Resume Activity",
    status: "in_progress",
  });

  const { state, openModal, closeModal, submitActivity } = createActivityModalHarness({
    completeItemFn: async () => ({ ok: true }),
  });

  openModal(state.messages[0]);
  await submitActivity('Option B: "Okay. If you ever feel like talking, I\'m here for you."', {
    activitySubmission: true,
    activityConfirmation: true,
    selectedOption: "B",
  });
  closeModal();

  assert.deepEqual(getActivityButtonState(state.messages[0], started), {
    label: "Review Activity",
    status: "completed",
  });

  // Reopen completed activity in review mode: must not duplicate completion records
  openModal(state.messages[0]);
  await submitActivity("Option B", {
    activitySubmission: true,
    activityConfirmation: true,
    selectedOption: "B",
  });
  assert.equal(state.completeItemCalls.length, 1);
});

test("video and question-based reflection resources are detected, validated, and submittable", () => {
  const playableVideo = {
    id: "video_08_01",
    progress_item_id: "video_08_01",
    progress_item_type: "video",
    type: "video",
    title: "Kind and Firm",
    description: "Tharushi and Kasun demonstrate compassionate boundaries.",
    url: "/Videos/Skill%208.mp4",
  };
  assert.equal(detectActivityRendererType(playableVideo), "video");
  assert.equal(isActivityDataComplete(playableVideo), true);
  assert.equal(canSubmitActivityModal(playableVideo, { practiceConfirmed: false }), false);
  assert.equal(canSubmitActivityModal(playableVideo, { practiceConfirmed: true }), true);

  const unplayableVideo = { ...playableVideo, url: null };
  assert.equal(detectActivityRendererType(unplayableVideo), "unsupported");
  assert.equal(isActivityDataComplete(unplayableVideo), false);

  const questionReflection = {
    id: "reflection_08_02",
    type: "reflection",
    title: "Reflection: Thinking Traps to Compassion",
    questions: ["Which thinking trap might prevent you from responding compassionately?"],
  };
  assert.equal(detectActivityRendererType(questionReflection), "reflection_text");
  assert.equal(isActivityDataComplete(questionReflection), true);
  assert.equal(canSubmitActivityModal(questionReflection, { reflectionText: "  " }), false);
  assert.equal(
    canSubmitActivityModal(questionReflection, { reflectionText: "In-group bias." }),
    true,
  );
});

test("ActivityRunner auto-completes video onEnded and hides Submit Activity button when no knowledge check exists", () => {
  const runnerUrl = new URL("../components/content/ActivityRunner.jsx", import.meta.url);
  const source = fs.readFileSync(runnerUrl, "utf8");
  assert.match(source, /onEnded=\{handleVideoEnded\}/);
  assert.match(source, /completionEvidencePayload:\s*\{\s*watched:\s*true\s*\}/);
  assert.match(source, /!\(rendererType === "video" && videoCheckQuestions\.length === 0\)/);
  assert.doesNotMatch(source, /Playback alone cannot complete this video/);
});
