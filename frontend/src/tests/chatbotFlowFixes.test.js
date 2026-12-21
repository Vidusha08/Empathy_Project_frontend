import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  extractCompletedItemIds,
  shouldRestoreDeferredActivity,
  shouldRestoreSessionFlow,
} from "../utils/chatbotStepFlow.js";

test("ChatPage has a single openActivityModal definition and resets refs on handleNewChat", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const matches = source.match(/const openActivityModal\s*=/g) || [];
  assert.equal(matches.length, 1, "ChatPage should not contain duplicate openActivityModal definitions");

  const newChatBlock = source.slice(
    source.indexOf("const handleNewChat"),
    source.indexOf("const handleNewChat") + 500,
  );
  assert.match(newChatBlock, /recommendedItemIdsRef\.current\.clear\(\)/);
  assert.match(newChatBlock, /pendingReflectionCompletions\.current\.clear\(\)/);
});

test("ChatPage incomplete objective guidance opens activity modal rather than blind complete button", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const recommendBlock = source.slice(
    source.indexOf("const recommendNextObjective"),
    source.indexOf("const handleSend"),
  );
  assert.match(recommendBlock, /flowAction:\s*"activity"/);
  assert.doesNotMatch(recommendBlock, /flowAction:\s*"complete"/);
});

test("ChatPage and ChatMessage do not hide true_false Quick Checks", () => {
  const chatPageSource = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const chatMsgSource = readFileSync(new URL("../components/chat/ChatMessage.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(chatPageSource, /isTrueFalseQuickCheck/);
  assert.doesNotMatch(chatMsgSource, /isTrueFalseQuickCheck/);
});

test("Issue E: completed recommended, followup, and deferred activities are not restored while incomplete activities are preserved", () => {
  const completedIds = extractCompletedItemIds({
    skills: [
      { skill_id: "skill_04", completed_item_ids: ["activity_04_02_spot_thinking_trap", "activity_04_01"] },
    ],
    completed_item_ids: ["grounding_04_01"],
  });

  // 1. Completed recommendedActivity is not restored
  assert.equal(
    shouldRestoreSessionFlow(
      { flowAction: "activity", recommendedActivity: { progress_item_id: "activity_04_02_spot_thinking_trap" } },
      completedIds,
    ),
    false,
  );

  // 2. Completed followupActivity is not restored
  assert.equal(
    shouldRestoreSessionFlow(
      { flowAction: "followup_confirm", followupActivity: { id: "activity_04_01" } },
      completedIds,
    ),
    false,
  );

  // 3. Completed deferred activity is not restored
  assert.equal(
    shouldRestoreDeferredActivity(
      { activity: { item_id: "activity_04_02_spot_thinking_trap" } },
      completedIds,
    ),
    false,
  );

  // 4. Incomplete activity is restored normally
  assert.equal(
    shouldRestoreSessionFlow(
      { flowAction: "activity", recommendedActivity: { progress_item_id: "activity_04_04_aspiration_or_expectation" } },
      completedIds,
    ),
    true,
  );
  assert.equal(
    shouldRestoreDeferredActivity(
      { activity: { progress_item_id: "activity_04_04_aspiration_or_expectation" } },
      completedIds,
    ),
    true,
  );

  // 5. Progress API failure (null/undefined) returns empty Set and allows restoration gracefully
  const emptyIds = extractCompletedItemIds(null);
  assert.equal(emptyIds.size, 0);
  assert.equal(
    shouldRestoreSessionFlow(
      { flowAction: "activity", recommendedActivity: { progress_item_id: "activity_04_04_aspiration_or_expectation" } },
      emptyIds,
    ),
    true,
  );
});

test("Issue E: ChatPage awaits getOverallProgress with getConversation before restoring sessionStorage flows", () => {
  const source = readFileSync(new URL("../pages/ChatPage.jsx", import.meta.url), "utf8");
  const reopenStart = source.indexOf('const requestedConvId = searchParams.get("conversationId")');
  const reopenBlock = source.slice(reopenStart, source.indexOf("const handleNewChat"));
  assert.match(reopenBlock, /Promise\.all\(\[\s*getConversation\(convKey\),\s*user \? getOverallProgress\(\)\.catch\(\(\) => null\)/);
  assert.match(reopenBlock, /extractCompletedItemIds\(progressData\)/);
  assert.match(reopenBlock, /if \(!shouldRestoreSessionFlow\(savedFlow, completedItemIdsRef\.current\)\) \{\s*sessionStorage\.removeItem\(`empathy_chat_flow_\$\{convKey\}`\);/);
  assert.match(reopenBlock, /if \(!shouldRestoreDeferredActivity\(deferred, completedItemIdsRef\.current\)\) \{\s*sessionStorage\.removeItem\(`empathy_deferred_activity_\$\{convKey\}`\);/);
});
