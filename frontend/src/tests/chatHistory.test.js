import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import api from "../utils/axiosInstance.js";
import { deleteConversation } from "../api/chatApi.js";
import { filterConversations, filterInteractions } from "../utils/chatHistory.js";

test("filterConversations matches title, last_message, and mode case-insensitively", () => {
  const conversations = [
    { conversation_id: "c1", title: "Active Listening", last_message: "How do I focus?", mode: "unified" },
    { conversation_id: "c2", title: "Exam Stress", last_message: "Feeling anxious before finals", mode: "general" },
    { conversation_id: "c3", title: "New Chat", last_message: "", mode: "unified" },
  ];

  assert.equal(filterConversations(conversations, "").length, 3);
  assert.equal(filterConversations(conversations, "   ").length, 3);
  assert.deepEqual(
    filterConversations(conversations, "listening").map((c) => c.conversation_id),
    ["c1"]
  );
  assert.deepEqual(
    filterConversations(conversations, "ANXIOUS").map((c) => c.conversation_id),
    ["c2"]
  );
  assert.deepEqual(filterConversations(conversations, "nonexistent"), []);
});

test("filterInteractions matches question and response text", () => {
  const interactions = [
    { question: "What is empathy?", response: "Understanding others' feelings." },
    { question: "Breathing exercise", response: [{ content: "Take a slow breath in." }] },
  ];

  assert.equal(filterInteractions(interactions, "").length, 2);
  assert.equal(filterInteractions(interactions, "empathy").length, 1);
  assert.equal(filterInteractions(interactions, "slow breath").length, 1);
  assert.equal(filterInteractions(interactions, "unrelated").length, 0);
});

test("deleteConversation calls DELETE /api/conversations/:id with encoded id", async () => {
  const originalDelete = api.delete;
  let calledUrl = null;
  api.delete = async (url) => {
    calledUrl = url;
    return { data: { deleted: true, conversation_id: "conv/1" } };
  };

  try {
    const result = await deleteConversation("conv/1");
    assert.equal(calledUrl, "/api/conversations/conv%2F1");
    assert.equal(result.deleted, true);
  } finally {
    api.delete = originalDelete;
  }
});

test("all locale files include search and delete history translation keys", () => {
  const requiredKeys = [
    "searchPlaceholder",
    "searchLabel",
    "clearSearch",
    "noSearchResults",
    "filteredCount",
    "delete",
    "deleteConfirmTitle",
    "deleteConfirmMessage",
    "cancel",
    "deleting",
    "deleteError",
    "deleteSuccess",
  ];

  for (const locale of ["en.json", "si.json", "ta.json"]) {
    const filePath = path.resolve(
      import.meta.dirname,
      "../i18n/locales",
      locale
    );
    const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
    for (const key of requiredKeys) {
      assert.ok(
        typeof data.history?.[key] === "string" && data.history[key].trim().length > 0,
        `${locale} is missing history.${key}`
      );
    }
  }
});
