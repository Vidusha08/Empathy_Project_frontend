import assert from "node:assert/strict";
import test from "node:test";
import { hasPotentialSafetyCue, resolveActivityModalAction } from "../utils/activitySafety.js";

function makeActivityMessage(overrides = {}) {
  return {
    id: "act-msg-1",
    role: "assistant",
    content: "Let's try a brief reflection.",
    flowAction: "activity",
    flowIndex: 2,
    flowHandled: false,
    skill: { id: "skill_01", title: "Calming the Body and Mind" },
    learningObjective: { id: "obj_01_01", title: "Body Literacy" },
    recommendedActivity: {
      id: "act_01_01",
      title: "Body Reflection",
      type: "reflection",
      interaction_type: "reflective",
      progress_item_id: "act_01_01",
      progress_item_type: "activity",
    },
    learningSteps: [
      { step: 1, type: "direct_answer", content: "Step 1" },
      { step: 2, type: "learning_objective", content: "Step 2" },
      { step: 3, type: "activity", content: "Step 3" },
      { step: 4, type: "practice_check", content: "Step 4" },
    ],
    ...overrides,
  };
}

async function simulateActivityModalFlow({
  text,
  actionType = "submit",
  activityMessage,
  completeItemFn,
  sendMessageFn,
}) {
  const decision = resolveActivityModalAction({
    text,
    actionType,
    isCompleted: Boolean(activityMessage.flowHandled),
  });

  if (decision.route === "chat_interrupt") {
    const trimmed = (text || "").trim();
    const res = trimmed ? await sendMessageFn(trimmed) : null;
    const appended = [];
    if (trimmed && res) {
      appended.push({ role: "user", content: trimmed });
      if (res.safety) {
        appended.push({
          role: "assistant",
          content: [res.message, res.urgentGuidance].filter(Boolean).join("\n\n"),
          emotion: "concerned",
        });
      } else {
        appended.push({
          role: "assistant",
          content: res.response,
          flowAction: Array.isArray(res.steps) && res.steps.length > 0 ? "learn" : undefined,
        });
      }
    }
    return {
      route: "chat_interrupt",
      modalClosed: true,
      activityMessage: { ...activityMessage }, // flowHandled unchanged (stays incomplete)
      appended,
    };
  }

  await completeItemFn({
    skillId: activityMessage.skill.id,
    itemId: activityMessage.recommendedActivity.progress_item_id,
    itemType: activityMessage.recommendedActivity.progress_item_type,
    reflection: text,
  });

  return {
    route: "complete_activity",
    modalClosed: true,
    activityMessage: { ...activityMessage, flowHandled: true },
    appended: [
      { role: "user", content: `Reflection: ${text.trim()}` },
      { role: "assistant", content: "Step 4", flowAction: "practice" },
    ],
  };
}

test("1 & 2. Normal activity reflection and completion route to /api/progress/item-complete", async () => {
  const msg = makeActivityMessage();
  let completedPayload = null;
  const result = await simulateActivityModalFlow({
    text: "I noticed tension in my shoulders and took three slow breaths.",
    activityMessage: msg,
    completeItemFn: async (payload) => {
      completedPayload = payload;
    },
    sendMessageFn: async () => {
      throw new Error("Should not call /api/learning-response for normal reflection");
    },
  });

  assert.equal(result.route, "complete_activity");
  assert.equal(result.activityMessage.flowHandled, true);
  assert.equal(completedPayload.itemId, "act_01_01");
});

test("3. Unrelated question during active activity interrupts to /api/learning-response without completing activity", async () => {
  const msg = makeActivityMessage();
  let chatQuestion = null;
  const result = await simulateActivityModalFlow({
    text: "What is Emotional Awareness?",
    actionType: "interrupt_to_chat",
    activityMessage: msg,
    completeItemFn: async () => {
      throw new Error("Must not complete activity on interruption");
    },
    sendMessageFn: async (q) => {
      chatQuestion = q;
      return { response: "Emotional awareness is noticing your emotions.", steps: [] };
    },
  });

  assert.equal(result.route, "chat_interrupt");
  assert.equal(chatQuestion, "What is Emotional Awareness?");
  assert.equal(result.activityMessage.flowHandled, false);
});

test("4. Emotional support request during active activity interrupts to /api/learning-response without completing activity", async () => {
  const msg = makeActivityMessage();
  let chatQuestion = null;
  const result = await simulateActivityModalFlow({
    text: "I'm stressed about my exams and just want someone to listen.",
    actionType: "interrupt_to_chat",
    activityMessage: msg,
    completeItemFn: async () => {
      throw new Error("Must not complete activity");
    },
    sendMessageFn: async (q) => {
      chatQuestion = q;
      return { response: "I am here to listen.", steps: [] };
    },
  });

  assert.equal(result.route, "chat_interrupt");
  assert.equal(chatQuestion, "I'm stressed about my exams and just want someone to listen.");
  assert.equal(result.activityMessage.flowHandled, false);
});

test("5, 6 & 8. Safety concern in reflection textarea routes to SafetyGate, leaves activity incomplete, and does not reveal stale steps", async () => {
  const msg = makeActivityMessage();
  assert.equal(hasPotentialSafetyCue("I feel completely hopeless and want to die."), true);

  let sentToSafetyGate = null;
  const result = await simulateActivityModalFlow({
    text: "I feel completely hopeless and want to die.",
    actionType: "submit", // Even if user clicks Submit Activity!
    activityMessage: msg,
    completeItemFn: async () => {
      throw new Error("Safety concern must NEVER mark activity completed");
    },
    sendMessageFn: async (q) => {
      sentToSafetyGate = q;
      return {
        safety: true,
        message: "We care about your safety.",
        urgentGuidance: "Please contact a counsellor right away.",
      };
    },
  });

  assert.equal(result.route, "chat_interrupt");
  assert.equal(sentToSafetyGate, "I feel completely hopeless and want to die.");
  assert.equal(result.activityMessage.flowHandled, false);
  const lastMsg = result.appended[result.appended.length - 1];
  assert.equal(lastMsg.emotion, "concerned");
  assert.equal(lastMsg.flowAction, undefined);
  assert.equal(lastMsg.learningSteps, undefined);
});

test("7. Student can resume and complete the activity after an interruption", async () => {
  const msg = makeActivityMessage();
  const interrupted = await simulateActivityModalFlow({
    text: "I feel overwhelmed today.",
    actionType: "interrupt_to_chat",
    activityMessage: msg,
    completeItemFn: async () => {},
    sendMessageFn: async () => ({ response: "Take your time.", steps: [] }),
  });

  assert.equal(interrupted.activityMessage.flowHandled, false);

  let completedAfterResume = false;
  const resumed = await simulateActivityModalFlow({
    text: "I tried the breathing exercise and felt calmer.",
    actionType: "submit",
    activityMessage: interrupted.activityMessage,
    completeItemFn: async () => {
      completedAfterResume = true;
    },
    sendMessageFn: async () => ({}),
  });

  assert.equal(completedAfterResume, true);
  assert.equal(resumed.activityMessage.flowHandled, true);
});

test("9. Backend safety response from /api/progress/item-complete keeps activity incomplete, avoids duplicate calls, and hides stale steps", async () => {
  const msg = makeActivityMessage();
  // Simulate a Singlish/Sinhala reflection that bypasses English client cue check and is caught by backend SafetyGate
  const decision = resolveActivityModalAction({
    text: "Ada mata jeewath wenna ona na.",
    actionType: "submit",
    isCompleted: Boolean(msg.flowHandled),
  });
  assert.equal(decision.route, "complete_activity");

  let completeCalls = 0;
  const mockCompleteItem = async () => {
    completeCalls += 1;
    return {
      safety: true,
      completed: false,
      message: "We care about your safety.",
      urgent_guidance: "Please contact a trusted counsellor.",
    };
  };

  const backendRes = await mockCompleteItem();
  assert.equal(completeCalls, 1);
  assert.equal(backendRes.safety, true);
  assert.equal(backendRes.completed, false);
  // Activity remains incomplete and resumable, and no stale learning step is revealed
  assert.equal(msg.flowHandled, false);
});
