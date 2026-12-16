import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSuggestedQuestions } from "../utils/suggestedQuestions.js";

// Simulate SuggestedQuestions rendering & click submission logic
function renderAndClickSuggestedQuestions(questions, { isLoading = false, onSelect } = {}) {
  const rendered = isLoading ? [] : normalizeSuggestedQuestions(questions, 4);
  const submitted = [];
  const click = (index) => {
    const q = rendered[index];
    if (q && typeof onSelect === "function") {
      onSelect(q);
      submitted.push(q);
    }
  };
  return { rendered, click, submitted };
}

test("normalizeSuggestedQuestions preserves Next Objective first and Another Incomplete Objective second", () => {
  const input = [
    "Can you explain the next objective about Emotional Awareness?",
    "Can you help me understand the objective about Identifying Thinking Traps?",
  ];
  const result = normalizeSuggestedQuestions(input);
  assert.deepEqual(result, input);
});

test("normalizeSuggestedQuestions deduplicates case-insensitively and removes invalid items", () => {
  const input = [
    "  Can you explain the next objective about Emotional Awareness? ",
    "can you explain the next objective about emotional awareness?",
    "",
    null,
    "Can you help me understand the objective about Self-Compassion?",
  ];
  const result = normalizeSuggestedQuestions(input);
  assert.deepEqual(result, [
    "Can you explain the next objective about Emotional Awareness?",
    "Can you help me understand the objective about Self-Compassion?",
  ]);
});

test("renders one suggestion when only one eligible incomplete objective exists", () => {
  const { rendered } = renderAndClickSuggestedQuestions([
    "Can you explain the next objective about Compassion?",
  ]);
  assert.equal(rendered.length, 1);
  assert.equal(rendered[0], "Can you explain the next objective about Compassion?");
});

test("renders zero suggestions when all objectives are completed or while loading", () => {
  assert.equal(renderAndClickSuggestedQuestions([]).rendered.length, 0);
  assert.equal(
    renderAndClickSuggestedQuestions(["Can you explain the next objective about Compassion?"], {
      isLoading: true,
    }).rendered.length,
    0,
  );
});

test("clicking each suggestion submits the exact corresponding question to the chatbot", () => {
  const sentMessages = [];
  const handleSend = (question) => sentMessages.push(question);

  const { rendered, click } = renderAndClickSuggestedQuestions(
    [
      "Can you explain the next objective about Emotional Awareness?",
      "Can you help me understand the objective about Identifying Thinking Traps?",
    ],
    { onSelect: handleSend },
  );

  assert.equal(rendered.length, 2);
  click(0);
  click(1);

  assert.deepEqual(sentMessages, [
    "Can you explain the next objective about Emotional Awareness?",
    "Can you help me understand the objective about Identifying Thinking Traps?",
  ]);
});
