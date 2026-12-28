import assert from "node:assert/strict";
import test from "node:test";
import { normalizeMarkdownText, stripInternalPromptMarkers } from "../utils/markdownFormat.js";
import { displayResponse } from "../utils/chatHistory.js";

test("normalizeMarkdownText strips legacy internal response style and preference markers", () => {
  assert.equal(
    normalizeMarkdownText("[RESPONSE STYLE: short]\n\nCarrying that tension can be exhausting."),
    "Carrying that tension can be exhausting.",
  );
  assert.equal(
    normalizeMarkdownText("[RESPONSE STYLE: long]\n[LANGUAGE PREFERENCE: English]\n### Helpful Steps\n\\* Take a breath"),
    "### Helpful Steps\n* Take a breath",
  );
  assert.equal(
    normalizeMarkdownText("Normal response with no marker."),
    "Normal response with no marker.",
  );
});

test("displayResponse cleans legacy internal markers from old saved conversations", () => {
  assert.equal(
    displayResponse("[RESPONSE STYLE: short]\n\nHere is a supportive reply."),
    "Here is a supportive reply.",
  );
  assert.equal(
    displayResponse({ content: "[RESPONSE STYLE: long]\nDetailed guidance." }),
    "Detailed guidance.",
  );
});

test("sanitization preserves legitimate student-facing bracketed text", () => {
  const cases = [
    "[Note: Take a slow breath] before continuing.",
    "[1] Pause and notice your shoulders.\n[2] Relax your jaw.",
    "[Tip: Try writing down one thought] when you feel overwhelmed.",
    "You can practice grounding [e.g., 5-4-3-2-1] anytime.",
  ];
  for (const text of cases) {
    assert.equal(stripInternalPromptMarkers(text), text);
    assert.equal(normalizeMarkdownText(text), text);
  }
});
