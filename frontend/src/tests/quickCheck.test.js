import assert from "node:assert/strict";
import test from "node:test";
import {
  findActiveQuickCheckMessage,
  isQuickCheckResponse,
  verifyQuickCheckAnswer,
} from "../utils/quickCheck.js";

function createQuickCheckHarness({ completeObjectiveFn, recommendNextFn, sendMessageFn }) {
  const state = {
    messages: [
      {
        id: "qc-1",
        role: "assistant",
        content: "Let's check one idea from what we explored.",
        skill: { id: "skill_01" },
        learningObjective: { id: "obj_01_02", objective_id: "obj_01_02", title: "Resilient Zone" },
        step: {
          step: 4,
          type: "practice_check",
          question_type: "true_false",
          question: "True or false: Leaving the resilient zone is unnatural.",
          correct_answer: false,
        },
        flowAction: "practice",
        flowIndex: 3,
        learningSteps: [
          { step: 1, type: "direct_answer", content: "Direct answer" },
          { step: 2, type: "learning_objective", content: "It is natural to be bumped out of the resilient zone." },
          { step: 3, type: "activity", content: "Activity" },
          {
            step: 4,
            type: "practice_check",
            question_type: "true_false",
            question: "True or false: Leaving the resilient zone is unnatural.",
            correct_answer: false,
          },
        ],
        interactionId: "int-1",
        flowHandled: false,
      },
    ],
    suggestedQuestions: ["Stale suggestion?"],
    objectiveCompletedCalls: [],
  };

  async function handleFlowMessage(text, action, sourceMessage) {
    if (!sourceMessage || sourceMessage.flowHandled) return;
    sourceMessage.flowHandled = true;
    state.suggestedQuestions = [];
    state.messages.push({ id: `user-${state.messages.length}`, role: "user", content: text });

    const result = verifyQuickCheckAnswer(sourceMessage.step, text);
    if (action === "practice") {
      if (result === null) {
        state.messages.push({
          id: `ai-${state.messages.length}`,
          role: "assistant",
          content: "I couldn't verify that answer, so I won't mark the objective complete. Let's keep practising.",
        });
        return;
      }
      if (result === true) {
        try {
          const payload = {
            source: "chatbot",
            interaction_id: sourceMessage.interactionId,
            quick_check_answer: ["true", "yes"].includes(text.trim().toLowerCase()),
          };
          await completeObjectiveFn(sourceMessage.skill.id, sourceMessage.learningObjective.id, payload);
          state.objectiveCompletedCalls.push(payload);
        } catch (error) {
          state.messages.push({
            id: `ai-${state.messages.length}`,
            role: "assistant",
            content: error.message || "I could not save your learning objective progress yet.",
          });
          return;
        }
        const nextQuestions = await recommendNextFn(sourceMessage, true);
        state.suggestedQuestions = nextQuestions;
      } else {
        const conceptStep = sourceMessage.learningSteps.find((s) => s.type === "learning_objective");
        state.messages.push({
          id: `ai-${state.messages.length}`,
          role: "assistant",
          content: `Not quite. Let's explain the idea another way:\n\n${conceptStep.content}`,
          skill: sourceMessage.skill,
          step: sourceMessage.step,
          flowAction: "practice",
          flowIndex: sourceMessage.flowIndex,
          learningSteps: sourceMessage.learningSteps,
          learningObjective: sourceMessage.learningObjective,
          interactionId: sourceMessage.interactionId,
          flowHandled: false,
        });
      }
    }
  }

  async function handleSend(text) {
    const question = text.trim();
    const activeQuickCheck = findActiveQuickCheckMessage(state.messages);
    if (activeQuickCheck) {
      if (isQuickCheckResponse(activeQuickCheck.step, question)) {
        await handleFlowMessage(question, "practice", activeQuickCheck);
        return;
      }
      state.suggestedQuestions = [];
      state.messages.push({ id: `user-${state.messages.length}`, role: "user", content: question });
      state.messages.push({
        id: `ai-${state.messages.length}`,
        role: "assistant",
        content: "Please answer the Quick Check above before we move on. You can select an option or type True or False.",
      });
      return;
    }
    await sendMessageFn(question);
  }

  return { state, handleFlowMessage, handleSend };
}

test("verifies matching true and false answers", () => {
  assert.equal(
    verifyQuickCheckAnswer({ correct_answer: true }, "True"),
    true,
  );
  assert.equal(
    verifyQuickCheckAnswer({ correct_answer: false }, "No"),
    true,
  );
});

test("rejects incorrect answers", () => {
  assert.equal(
    verifyQuickCheckAnswer({ correct_answer: true }, "False"),
    false,
  );
});

test("verifies matching string answers for multiple choice", () => {
  assert.equal(
    verifyQuickCheckAnswer({ correct_answer: "Self-compassion" }, "Self-compassion"),
    true,
  );
  assert.equal(
    verifyQuickCheckAnswer({ correct_answer: "Self-compassion" }, "Criticism"),
    false,
  );
});

test("does not verify missing or invalid answer keys or responses", () => {
  assert.equal(verifyQuickCheckAnswer({}, "True"), null);
  assert.equal(verifyQuickCheckAnswer({ correct_answer: 1 }, "True"), null);
  assert.equal(verifyQuickCheckAnswer({ correct_answer: null }, "True"), null);
  assert.equal(verifyQuickCheckAnswer({ correct_answer: true }, "Maybe"), null);
  assert.equal(verifyQuickCheckAnswer({ correct_answer: "Option" }, null), null);
});

test("findActiveQuickCheckMessage returns latest unhandled practice message", () => {
  const active = findActiveQuickCheckMessage([
    { id: 1, role: "assistant", flowAction: "practice", flowHandled: true, step: { type: "practice_check" } },
    { id: 2, role: "user", content: "True" },
    { id: 3, role: "assistant", flowAction: "practice", flowHandled: false, step: { type: "practice_check" } },
  ]);
  assert.equal(active?.id, 3);
  assert.equal(
    findActiveQuickCheckMessage([
      { id: 1, role: "assistant", flowAction: "practice", flowHandled: true, step: { type: "practice_check" } },
    ]),
    null,
  );
});

test("isQuickCheckResponse matches True/False and multiple choice options only", () => {
  assert.equal(isQuickCheckResponse({ correct_answer: false }, "True"), true);
  assert.equal(isQuickCheckResponse({ correct_answer: false }, "false"), true);
  assert.equal(isQuickCheckResponse({ correct_answer: false }, "What is stress?"), false);
  assert.equal(
    isQuickCheckResponse({ correct_answer: "B", options: ["A", "B", "C"] }, "b"),
    true,
  );
  assert.equal(
    isQuickCheckResponse({ correct_answer: "B", options: ["A", "B", "C"] }, "hello"),
    false,
  );
});

test("incorrect Quick Check answer displays retry with preserved metadata and hides Suggested Questions", async () => {
  const { state, handleFlowMessage } = createQuickCheckHarness({
    completeObjectiveFn: async () => {
      throw new Error("should not complete on wrong answer");
    },
    recommendNextFn: async () => ["Next?"],
    sendMessageFn: async () => {},
  });

  await handleFlowMessage("True", "practice", state.messages[0]);

  assert.equal(state.suggestedQuestions.length, 0);
  assert.equal(state.objectiveCompletedCalls.length, 0);
  const retryMsg = state.messages.at(-1);
  assert.equal(retryMsg.flowAction, "practice");
  assert.equal(retryMsg.flowIndex, 3);
  assert.equal(retryMsg.flowHandled, false);
  assert.equal(retryMsg.learningObjective.id, "obj_01_02");
  assert.match(retryMsg.content, /Not quite\./);
});

test("correct answer on retry triggers objective completion and reveals next Suggested Questions", async () => {
  const { state, handleFlowMessage } = createQuickCheckHarness({
    completeObjectiveFn: async () => ({ ok: true }),
    recommendNextFn: async () => ["How can I practice grounding?"],
    sendMessageFn: async () => {},
  });

  await handleFlowMessage("True", "practice", state.messages[0]);
  assert.equal(state.suggestedQuestions.length, 0);

  const retryMsg = findActiveQuickCheckMessage(state.messages);
  assert.ok(retryMsg);
  await handleFlowMessage("False", "practice", retryMsg);

  assert.equal(state.objectiveCompletedCalls.length, 1);
  assert.equal(state.objectiveCompletedCalls[0].quick_check_answer, false);
  assert.deepEqual(state.suggestedQuestions, ["How can I practice grounding?"]);
});

test("typed True/False routes through existing Quick Check verification logic", async () => {
  const { state, handleSend } = createQuickCheckHarness({
    completeObjectiveFn: async () => ({ ok: true }),
    recommendNextFn: async () => ["Follow-up?"],
    sendMessageFn: async () => {
      throw new Error("should not call sendMessage when answering Quick Check");
    },
  });

  await handleSend("false");
  assert.equal(state.objectiveCompletedCalls.length, 1);
  assert.equal(state.objectiveCompletedCalls[0].quick_check_answer, false);
  assert.deepEqual(state.suggestedQuestions, ["Follow-up?"]);
});

test("unrelated chat message during active Quick Check does not interrupt the quiz", async () => {
  let sendCalled = false;
  const { state, handleSend } = createQuickCheckHarness({
    completeObjectiveFn: async () => ({ ok: true }),
    recommendNextFn: async () => ["Follow-up?"],
    sendMessageFn: async () => {
      sendCalled = true;
    },
  });

  await handleSend("Tell me about empathy");
  assert.equal(sendCalled, false);
  assert.equal(state.suggestedQuestions.length, 0);
  assert.equal(findActiveQuickCheckMessage(state.messages)?.id, "qc-1");
  assert.match(state.messages.at(-1).content, /Please answer the Quick Check above/);
});

test("completion API failure handles error without marking objective complete or showing Suggested Questions", async () => {
  let recommendCalled = false;
  const { state, handleFlowMessage } = createQuickCheckHarness({
    completeObjectiveFn: async () => {
      throw new Error("Complete the objective activity before completing this objective.");
    },
    recommendNextFn: async () => {
      recommendCalled = true;
      return ["Should not appear"];
    },
    sendMessageFn: async () => {},
  });

  await handleFlowMessage("False", "practice", state.messages[0]);
  assert.equal(state.objectiveCompletedCalls.length, 0);
  assert.equal(recommendCalled, false);
  assert.equal(state.suggestedQuestions.length, 0);
  assert.equal(
    state.messages.at(-1).content,
    "Complete the objective activity before completing this objective.",
  );
});
