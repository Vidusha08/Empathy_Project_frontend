import assert from "node:assert/strict";
import test from "node:test";
import {
  findActiveQuickCheckMessage,
  getAssessmentPresentation,
  isTrueFalseQuickCheck,
  isQuickCheckResponse,
  resolveQuickCheckSubmission,
} from "../utils/quickCheck.js";

function makeQuickCheck(overrides = {}) {
  return {
    id: "qc-1",
    role: "assistant",
    flowAction: "practice",
    flowHandled: false,
    step: {
      type: "practice_check",
      question_type: "multiple_choice",
      question: "Which response is most helpful?",
      options: ["A", "B"],
      correct_answer: "B",
    },
    ...overrides,
  };
}

function makeTrueFalseQuickCheck() {
  return {
    ...makeQuickCheck(),
    step: {
      type: "practice_check",
      question_type: "true_false",
      question: "True or false: Leaving the resilient zone is unnatural.",
      options: ["True", "False"],
      correct_answer: false,
    },
  };
}

function createConversationHarness({ sendMessageFn }) {
  const state = {
    messages: [makeQuickCheck()],
    suggestedQuestions: ["Old suggestion"],
    assessmentLoading: false,
    assessmentRequests: [],
    inFlight: false,
  };

  async function handleSend(question) {
    if (state.inFlight) return;
    state.inFlight = true;
    state.assessmentLoading = true;
    state.suggestedQuestions = [];
    state.messages.push({ role: "user", content: question });

    try {
      const response = await sendMessageFn(question);
      state.assessmentRequests.push(question);
      if (response.safety) {
        state.messages.push({
          role: "assistant",
          content: response.message,
          emotion: "concerned",
        });
        return;
      }

      const presentation = getAssessmentPresentation(
        response.assessment,
        response.duplicate_submission,
      );
      state.messages.push({
        role: "assistant",
        content: response.response,
        assessment: presentation,
      });
      if (response.assessment?.suggested_next_step === "retry") {
        state.messages.push({
          ...makeQuickCheck({ id: `qc-retry-${state.messages.length}` }),
          flowHandled: false,
        });
      } else if (response.assessment) {
        state.messages[0].flowHandled = true;
      }
      state.suggestedQuestions = response.suggested_questions || [];
    } catch (error) {
      if (error?.response?.status === 423) {
        state.messages.push({
          role: "assistant",
          content: error.response.data.message,
          emotion: "concerned",
        });
      } else {
        throw error;
      }
    } finally {
      state.assessmentLoading = false;
      state.inFlight = false;
    }
  }

  return { state, handleSend };
}

test("True/False Quick Checks are active learning prompts and route True/False answers", () => {
  const check = makeTrueFalseQuickCheck();
  assert.equal(isTrueFalseQuickCheck(check.step), true);
  assert.equal(isQuickCheckResponse(check.step, "True"), true);
  assert.equal(isQuickCheckResponse(check.step, "False"), true);
  assert.deepEqual(resolveQuickCheckSubmission([check], "True"), {
    mode: "quick_check",
    activeQuickCheck: check,
  });
  assert.equal(findActiveQuickCheckMessage([check]), check);
});

test("Multiple-choice Quick Check routing validates answer shape, not correctness", () => {
  const check = makeQuickCheck();
  assert.equal(isQuickCheckResponse(check.step, "A"), true);
  assert.equal(isQuickCheckResponse(check.step, "B"), true);
  assert.equal(isQuickCheckResponse(check.step, "Maybe"), false);
  assert.deepEqual(resolveQuickCheckSubmission([check], "A"), {
    mode: "quick_check",
    activeQuickCheck: check,
  });
  assert.equal(resolveQuickCheckSubmission([check], "What is stress?").mode, "chat");
});

test("Yes/No, True/False, and multiple-choice formats remain routed to the backend", () => {
  assert.equal(isQuickCheckResponse({ question_type: "yes_no" }, "No"), true);
  assert.equal(isQuickCheckResponse({ question_type: "true_false" }, "True"), true);
  assert.equal(
    isQuickCheckResponse({ question_type: "multiple_choice", options: ["A", "B"] }, "B"),
    true,
  );
  assert.equal(
    isQuickCheckResponse({ question_type: "multiple_choice", options: ["A", "B"] }, "C"),
    false,
  );
});

test("findActiveQuickCheckMessage returns the latest unhandled practice message", () => {
  const active = findActiveQuickCheckMessage([
    makeQuickCheck({ id: "qc-done", flowHandled: true }),
    { role: "user", content: "False" },
    makeQuickCheck({ id: "qc-active" }),
  ]);
  assert.equal(active?.id, "qc-active");
  assert.equal(findActiveQuickCheckMessage([makeQuickCheck({ flowHandled: true })]), null);
});

test("backend correct and incorrect results drive assessment presentation", () => {
  const correct = getAssessmentPresentation({
    outcome: "correct",
    verified: true,
    feedback: "Correct.",
    objective_completed: true,
    progress_mutation_applied: true,
  });
  assert.equal(correct.title, "Correct");
  assert.equal(correct.objectiveCompleted, true);
  assert.match(correct.detail, /Correct/);

  const incorrect = getAssessmentPresentation({
    outcome: "incorrect",
    feedback: "Try again.",
    objective_completed: false,
  });
  assert.equal(incorrect.title, "Not quite yet");
  assert.equal(incorrect.objectiveCompleted, false);

  assert.equal(
    getAssessmentPresentation({ outcome: "correct", verified: false }).title,
    "Assessment result needs review",
  );
});

test("reflection result stays separate from objective completion; absent fields remain absent", () => {
  const reflection = getAssessmentPresentation({
    outcome: "reflective_acknowledged",
    feedback: "Thank you for sharing.",
    objective_completion_eligible: false,
    objective_completed: false,
  });
  assert.equal(reflection.title, "Reflection received");
  assert.equal(reflection.objectiveCompleted, false);
  assert.equal(getAssessmentPresentation(null), null);
  assert.equal(getAssessmentPresentation({}).title, "Assessment update");
});

test("Quick Check answer is submitted through learning-response and backend retry result is shown", async () => {
  const calls = [];
  const { state, handleSend } = createConversationHarness({
    sendMessageFn: async (question) => {
      calls.push(question);
      return {
        response: "That answer is not quite right.",
        assessment: {
          outcome: "incorrect",
          verified: false,
          feedback: "Review the idea and try again.",
          suggested_next_step: "retry",
          objective_completed: false,
        },
      };
    },
  });

  await handleSend("A");

  assert.deepEqual(calls, ["A"]);
  assert.deepEqual(state.assessmentRequests, ["A"]);
  assert.equal(state.messages.at(-2).assessment.title, "Not quite yet");
  assert.ok(findActiveQuickCheckMessage(state.messages));
});

test("backend-confirmed correct outcome is displayed without client progress calls", async () => {
  let requestCount = 0;
  const { state, handleSend } = createConversationHarness({
    sendMessageFn: async () => {
      requestCount += 1;
      return {
        response: "Correct.",
        assessment: {
          outcome: "correct",
          verified: true,
          feedback: "Great job.",
          objective_completed: true,
          progress_mutation_applied: true,
          suggested_next_step: "continue_to_next_objective",
        },
        suggested_questions: ["What would you like to explore next?"],
      };
    },
  });

  await handleSend("B");

  assert.equal(requestCount, 1);
  assert.equal(state.messages.at(-1).assessment.objectiveCompleted, true);
  assert.equal(findActiveQuickCheckMessage(state.messages), null);
  assert.deepEqual(state.suggestedQuestions, ["What would you like to explore next?"]);
});

test("assessment processing state blocks duplicate submissions", async () => {
  let resolveResponse;
  let requestCount = 0;
  const { state, handleSend } = createConversationHarness({
    sendMessageFn: () => {
      requestCount += 1;
      return new Promise((resolve) => {
        resolveResponse = resolve;
      });
    },
  });

  const firstSubmission = handleSend("False");
  await Promise.resolve();
  assert.equal(state.assessmentLoading, true);
  await handleSend("False");
  assert.equal(requestCount, 1);

  resolveResponse({
    response: "Correct.",
    assessment: { outcome: "correct", feedback: "Correct.", suggested_next_step: "continue" },
  });
  await firstSubmission;
  assert.equal(state.assessmentLoading, false);
});

test("HTTP 423 keeps the Quick Check resumable and displays the structured safety message", async () => {
  const { state, handleSend } = createConversationHarness({
    sendMessageFn: async () => {
      throw {
        response: {
          status: 423,
          data: { message: "Please reach out for support.", access_restricted: true },
        },
      };
    },
  });

  await handleSend("False");
  assert.match(state.messages.at(-1).content, /reach out for support/);
  assert.equal(findActiveQuickCheckMessage(state.messages)?.id, "qc-1");
});

test("unrelated empathy conversation is sent to the backend and leaves Quick Check pending", async () => {
  let sentMessage;
  const { state, handleSend } = createConversationHarness({
    sendMessageFn: async (question) => {
      sentMessage = question;
      return { response: "I'm here to listen." };
    },
  });

  await handleSend("I'm stressed about my exams.");
  assert.equal(sentMessage, "I'm stressed about my exams.");
  assert.equal(findActiveQuickCheckMessage(state.messages)?.id, "qc-1");
});
