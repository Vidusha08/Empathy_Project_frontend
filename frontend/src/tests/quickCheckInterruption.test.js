import assert from "node:assert/strict";
import test from "node:test";
import {
  findActiveQuickCheckMessage,
  isQuickCheckResponse,
  resolveQuickCheckSubmission,
  verifyQuickCheckAnswer,
} from "../utils/quickCheck.js";

function makeTrueFalseQuickCheck(overrides = {}) {
  return {
    id: "qc-tf-1",
    role: "assistant",
    content: "Let's check your understanding.",
    flowAction: "practice",
    flowHandled: false,
    skill: { id: "skill_01", title: "Calming the Body and Mind" },
    learningObjective: { id: "obj_01_01", title: "Body Literacy" },
    step: {
      step: 4,
      type: "practice_check",
      question_type: "true_false",
      question: "Body literacy means noticing physical sensations without judgment.",
      options: ["True", "False"],
      correct_answer: true,
    },
    ...overrides,
  };
}

function makeMcqQuickCheck(overrides = {}) {
  return {
    id: "qc-mcq-1",
    role: "assistant",
    content: "Let's check your understanding.",
    flowAction: "practice",
    flowHandled: false,
    skill: { id: "skill_03", title: "Emotional Awareness" },
    learningObjective: { id: "obj_03_01", title: "Understanding Emotions" },
    step: {
      step: 4,
      type: "practice_check",
      question_type: "multiple_choice",
      question: "What helps us notice emotions before they escalate?",
      options: ["Tracking triggers", "Ignoring feelings", "Blaming others"],
      correct_answer: "Tracking triggers",
    },
    ...overrides,
  };
}

async function simulateHandleSend({
  question,
  messages,
  conversationId = "conv-qc-1",
  answerStyle = "short",
  sendMessageFn,
  completeObjectiveFn,
}) {
  const submission = resolveQuickCheckSubmission(messages, question);
  if (submission.mode === "quick_check" && submission.activeQuickCheck) {
    const verified = verifyQuickCheckAnswer(submission.activeQuickCheck.step, question);
    const updatedMessages = messages.map((m) =>
      m.id === submission.activeQuickCheck.id ? { ...m, flowHandled: true } : m,
    );
    if (verified === true) {
      await completeObjectiveFn({
        skillId: submission.activeQuickCheck.skill.id,
        objectiveId: submission.activeQuickCheck.learningObjective.id,
        answer: question,
      });
    }
    return { path: "quick_check", verified, messages: updatedMessages };
  }

  const historyPayload = messages
    .filter((m) => m && m.id !== 1 && typeof m.content === "string" && m.content.trim() && (m.role === "user" || m.role === "assistant"))
    .map((m) => ({ role: m.role, content: m.content.trim() }));

  const nextMessages = [...messages, { id: "user-new", role: "user", content: question }];
  const res = await sendMessageFn(question, answerStyle, historyPayload, conversationId);

  if (res.safety) {
    return {
      path: "safety",
      messages: [
        ...nextMessages,
        {
          id: "safety-msg",
          role: "assistant",
          content: [res.message, res.urgentGuidance].filter(Boolean).join("\n\n"),
          emotion: "concerned",
        },
      ],
    };
  }

  return {
    path: "learning_response",
    messages: [
      ...nextMessages,
      {
        id: "assistant-new",
        role: "assistant",
        content: res.response,
        flowAction: Array.isArray(res.steps) && res.steps.length > 0 ? "learn" : undefined,
      },
    ],
  };
}

test("1. Valid True/False answer routes to Quick Check completion", async () => {
  const qc = makeTrueFalseQuickCheck();
  let completedArgs = null;
  const result = await simulateHandleSend({
    question: "True",
    messages: [qc],
    sendMessageFn: async () => {
      throw new Error("Should not call /api/learning-response for valid Quick Check answer");
    },
    completeObjectiveFn: async (args) => {
      completedArgs = args;
    },
  });

  assert.equal(result.path, "quick_check");
  assert.equal(result.verified, true);
  assert.deepEqual(completedArgs, { skillId: "skill_01", objectiveId: "obj_01_01", answer: "True" });
  assert.equal(result.messages[0].flowHandled, true);
});

test("2. Valid MCQ answer routes to Quick Check completion", async () => {
  const qc = makeMcqQuickCheck();
  let completedArgs = null;
  const result = await simulateHandleSend({
    question: "Tracking triggers",
    messages: [qc],
    sendMessageFn: async () => {
      throw new Error("Should not call /api/learning-response for valid MCQ Quick Check answer");
    },
    completeObjectiveFn: async (args) => {
      completedArgs = args;
    },
  });

  assert.equal(result.path, "quick_check");
  assert.equal(result.verified, true);
  assert.deepEqual(completedArgs, { skillId: "skill_03", objectiveId: "obj_03_01", answer: "Tracking triggers" });
  assert.equal(result.messages[0].flowHandled, true);
});

test("3. Unrelated free-text question during Quick Check is not blocked and reaches /api/learning-response", async () => {
  const qc = makeTrueFalseQuickCheck();
  let capturedCall = null;
  const result = await simulateHandleSend({
    question: "What is Emotional Awareness?",
    messages: [qc],
    conversationId: "conv-unrelated",
    sendMessageFn: async (question, style, history, convId) => {
      capturedCall = { question, style, history, convId };
      return { response: "Emotional awareness is noticing emotions as they arise.", steps: [] };
    },
    completeObjectiveFn: async () => {
      throw new Error("Should not complete Quick Check");
    },
  });

  assert.equal(result.path, "learning_response");
  assert.equal(capturedCall.question, "What is Emotional Awareness?");
  assert.equal(capturedCall.convId, "conv-unrelated");
  assert.equal(capturedCall.history.length, 1);
});

test("4. Emotional support message during Quick Check reaches /api/learning-response", async () => {
  const qc = makeMcqQuickCheck();
  let called = false;
  const result = await simulateHandleSend({
    question: "I'm stressed about my exams and just need someone to listen.",
    messages: [qc],
    sendMessageFn: async () => {
      called = true;
      return { response: "I'm right here to listen.", steps: [] };
    },
    completeObjectiveFn: async () => {},
  });

  assert.equal(called, true);
  assert.equal(result.path, "learning_response");
});

test("5. Safety concern during Quick Check reaches /api/learning-response (SafetyGate)", async () => {
  const qc = makeTrueFalseQuickCheck();
  let calledWith = null;
  const result = await simulateHandleSend({
    question: "I feel completely hopeless and want to die.",
    messages: [qc],
    sendMessageFn: async (q) => {
      calledWith = q;
      return {
        safety: true,
        message: "We care about your safety. Please reach out for support.",
        urgentGuidance: "Contact a trusted counsellor immediately.",
      };
    },
    completeObjectiveFn: async () => {
      throw new Error("Safety message must not complete objective");
    },
  });

  assert.equal(calledWith, "I feel completely hopeless and want to die.");
  assert.equal(result.path, "safety");
});

test("6 & 7. Quick Check remains incomplete after free-text interruption and normal completion still works afterward", async () => {
  const qc = makeTrueFalseQuickCheck();
  const afterInterrupt = await simulateHandleSend({
    question: "Wait, why did my friend get upset with me?",
    messages: [qc],
    sendMessageFn: async () => ({ response: "Do you want to share what happened?", steps: [] }),
    completeObjectiveFn: async () => {},
  });

  // Active Quick Check is still incomplete and discoverable
  const stillActive = findActiveQuickCheckMessage(afterInterrupt.messages);
  assert.ok(stillActive);
  assert.equal(stillActive.id, qc.id);
  assert.equal(stillActive.flowHandled, false);

  // Student can still complete the Quick Check normally afterward
  let completed = false;
  const afterCompletion = await simulateHandleSend({
    question: "True",
    messages: afterInterrupt.messages,
    sendMessageFn: async () => {
      throw new Error("Should submit Quick Check, not /api/learning-response");
    },
    completeObjectiveFn: async () => {
      completed = true;
    },
  });

  assert.equal(completed, true);
  assert.equal(afterCompletion.path, "quick_check");
  assert.equal(findActiveQuickCheckMessage(afterCompletion.messages), null);
});

test("8. Safety response renders concern message and does not reveal or advance stale learning steps", async () => {
  const qc = makeMcqQuickCheck();
  const result = await simulateHandleSend({
    question: "I want to hurt myself tonight.",
    messages: [qc],
    sendMessageFn: async () => ({
      safety: true,
      message: "Please reach out for immediate support.",
      urgentGuidance: "Call emergency services or a trusted adult.",
    }),
    completeObjectiveFn: async () => {},
  });

  const lastMsg = result.messages[result.messages.length - 1];
  assert.equal(lastMsg.role, "assistant");
  assert.equal(lastMsg.emotion, "concerned");
  assert.equal(lastMsg.flowAction, undefined);
  assert.equal(lastMsg.learningSteps, undefined);
  assert.equal(isQuickCheckResponse(qc.step, "I want to hurt myself tonight."), false);
});
