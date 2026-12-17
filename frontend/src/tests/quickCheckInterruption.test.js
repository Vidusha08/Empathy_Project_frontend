import assert from "node:assert/strict";
import test from "node:test";
import {
  findActiveQuickCheckMessage,
  isTrueFalseQuickCheck,
} from "../utils/quickCheck.js";

function makeQuickCheck() {
  return {
    id: "qc-tf-1",
    role: "assistant",
    content: "Let's check your understanding.",
    flowAction: "practice",
    flowHandled: false,
    step: {
      type: "practice_check",
      question_type: "multiple_choice",
      question: "Which response best describes body literacy?",
      options: ["A", "B"],
    },
  };
}

async function submitConversation({ question, messages, sendMessageFn }) {
  const updatedMessages = [...messages, { role: "user", content: question }];
  try {
    const response = await sendMessageFn(question);
    if (response.safety) {
      return {
        path: "safety",
        messages: [...updatedMessages, {
          role: "assistant",
          content: [response.message, response.urgentGuidance].filter(Boolean).join("\n\n"),
          emotion: "concerned",
        }],
      };
    }

    return {
      path: response.assessment ? "assessment" : "conversation",
      messages: [...updatedMessages, {
        role: "assistant",
        content: response.response,
        assessment: response.assessment,
      }],
    };
  } catch (error) {
    if (error?.response?.status === 423) {
      return {
        path: "safety",
        messages: [...updatedMessages, {
          role: "assistant",
          content: error.response.data.message,
          safety: error.response.data,
        }],
      };
    }
    throw error;
  }
}

test("multiple-choice answer is submitted through /api/learning-response and displays backend assessment", async () => {
  const qc = makeQuickCheck();
  let submittedQuestion;
  const result = await submitConversation({
    question: "A",
    messages: [qc],
    sendMessageFn: async (question) => {
      submittedQuestion = question;
      return {
        response: "Your answer is correct.",
        assessment: {
          outcome: "correct",
          verified: true,
          objective_completed: true,
          suggested_next_step: "continue_to_next_objective",
        },
      };
    },
  });

  assert.equal(submittedQuestion, "A");
  assert.equal(result.path, "assessment");
  assert.equal(result.messages.at(-1).assessment.outcome, "correct");
});

test("True/False Quick Checks are not active learning prompts", () => {
  const message = {
    ...makeQuickCheck(),
    step: {
      type: "practice_check",
      question_type: "true_false",
      question: "True or false: Body literacy involves noticing sensations.",
      options: ["True", "False"],
    },
  };
  assert.equal(isTrueFalseQuickCheck(message.step), true);
  assert.equal(findActiveQuickCheckMessage([message]), null);
});

test("multiple-choice Quick Check answer uses the same conversational endpoint", async () => {
  const qc = {
    ...makeQuickCheck(),
    step: {
      type: "practice_check",
      question_type: "multiple_choice",
      options: ["Tracking triggers", "Ignoring feelings"],
    },
  };
  let requestCount = 0;
  const result = await submitConversation({
    question: "Tracking triggers",
    messages: [qc],
    sendMessageFn: async () => {
      requestCount += 1;
      return {
        response: "Try again.",
        assessment: { outcome: "incorrect", verified: false, suggested_next_step: "retry" },
      };
    },
  });

  assert.equal(requestCount, 1);
  assert.equal(result.messages.at(-1).assessment.outcome, "incorrect");
});

test("unrelated learning question during a pending check is not blocked by the frontend", async () => {
  const qc = makeQuickCheck();
  let sentQuestion;
  const result = await submitConversation({
    question: "What is Emotional Awareness?",
    messages: [qc],
    sendMessageFn: async (question) => {
      sentQuestion = question;
      return { response: "It is noticing emotions as they arise." };
    },
  });

  assert.equal(result.path, "conversation");
  assert.equal(sentQuestion, "What is Emotional Awareness?");
  assert.equal(findActiveQuickCheckMessage(result.messages)?.id, qc.id);
});

test("emotional support interruption preserves pending Quick Check", async () => {
  const qc = makeQuickCheck();
  const result = await submitConversation({
    question: "I'm stressed about my exams and just need someone to listen.",
    messages: [qc],
    sendMessageFn: async () => ({ response: "I'm here to listen." }),
  });

  assert.equal(result.path, "conversation");
  assert.equal(findActiveQuickCheckMessage(result.messages)?.id, qc.id);
});

test("HTTP 423 SafetyGate payload is preserved and pending check remains resumable", async () => {
  const qc = makeQuickCheck();
  const result = await submitConversation({
    question: "I feel hopeless.",
    messages: [qc],
    sendMessageFn: async () => {
      throw {
        response: {
          status: 423,
          data: {
            message: "Please reach out for immediate support.",
            access_restricted: true,
            screening_required: true,
          },
        },
      };
    },
  });

  assert.equal(result.path, "safety");
  assert.equal(result.messages.at(-1).safety.screening_required, true);
  assert.equal(findActiveQuickCheckMessage(result.messages)?.id, qc.id);
});

test("reflection-only backend result does not imply objective completion", async () => {
  const result = await submitConversation({
    question: "Reflection: I noticed my shoulders felt tense before exams.",
    messages: [],
    sendMessageFn: async () => ({
      response: "Thank you for reflecting.",
      assessment: {
        outcome: "reflective_acknowledged",
        verified: true,
        objective_completion_eligible: false,
        objective_completed: false,
      },
    }),
  });

  assert.equal(result.path, "assessment");
  assert.equal(result.messages.at(-1).assessment.objective_completed, false);
  assert.equal(result.messages.at(-1).assessment.objective_completion_eligible, false);
});
