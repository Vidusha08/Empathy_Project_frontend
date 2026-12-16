import assert from "node:assert/strict";
import test from "node:test";
import { useChatStore, generateConversationId } from "../store/chatStore.js";
import api from "../utils/axiosInstance.js";
import { sendMessage } from "../api/chatApi.js";
import { sendGeneralEmpathyMessage, getLearningRecommendations } from "../api/generalEmpathyApi.js";

test("generateConversationId creates unique conversation IDs", () => {
  const id1 = generateConversationId();
  const id2 = generateConversationId();
  assert.ok(typeof id1 === "string" && id1.startsWith("conv-"));
  assert.ok(typeof id2 === "string" && id2.startsWith("conv-"));
  assert.notEqual(id1, id2);
});

test("startNewChat creates a new conversationId and resets chat state without keeping old messages", () => {
  const store = useChatStore.getState();
  const firstId = store.conversationId;

  store.addMessage({ id: 101, role: "user", content: "Old conversation message" });
  store.addMessage({ id: 102, role: "assistant", content: "Old conversation reply" });
  assert.equal(useChatStore.getState().messages.length > 1, true);

  const secondId = useChatStore.getState().startNewChat("Jordan");
  const updated = useChatStore.getState();

  assert.notEqual(secondId, firstId);
  assert.equal(updated.conversationId, secondId);
  assert.equal(updated.messages.length, 1);
  assert.equal(updated.messages[0].id, 1);
  assert.ok(updated.messages[0].content.includes("Jordan"));
  assert.equal(
    updated.messages.some((m) => m.content === "Old conversation message"),
    false
  );
});

test("loadConversation reopens a saved conversation without leaking active messages", () => {
  const store = useChatStore.getState();
  store.startNewChat("Jordan");
  store.addMessage({ id: 201, role: "user", content: "Temporary active chat" });

  const savedMessages = [
    { id: "r-1", role: "user", content: "Saved question from yesterday" },
    { id: "r-2", role: "assistant", content: "Saved answer from yesterday" },
  ];
  useChatStore.getState().loadConversation("conv-saved-123", savedMessages, "Jordan");

  const state = useChatStore.getState();
  assert.equal(state.conversationId, "conv-saved-123");
  assert.equal(state.messages.length, 2);
  assert.equal(state.messages[0].content, "Saved question from yesterday");
  assert.equal(
    state.messages.some((m) => m.content === "Temporary active chat"),
    false
  );
});

test("switching studentId isolates conversationId and resets messages", () => {
  const store = useChatStore.getState();
  store.setStudentId("STU-1");
  const conv1 = useChatStore.getState().conversationId;
  store.addMessage({ id: 301, role: "user", content: "Student 1 private message" });

  useChatStore.getState().setStudentId("STU-2");
  const state2 = useChatStore.getState();
  assert.notEqual(state2.conversationId, conv1);
  assert.equal(state2.messages.length, 1);
  assert.equal(
    state2.messages.some((m) => m.content === "Student 1 private message"),
    false
  );
});

test("sendMessage and sendGeneralEmpathyMessage include active conversation_id in request payload", async () => {
  const originalPost = api.post;
  const posted = [];
  api.post = async (url, payload) => {
    posted.push({ url, payload });
    if (url === "/api/learning-response") {
      return {
        data: {
          response: "SEEK reply",
          conversation_id: payload.conversation_id,
          steps: [],
        },
      };
    }
    if (url === "/api/general-empathy-chat") {
      return {
        data: {
          response: "Empathy reply",
          conversation_id: payload.conversation_id,
        },
      };
    }
    return { data: { status: "no_recommendations", recommendations: [] } };
  };

  try {
    const seekRes = await sendMessage("What is empathy?", "short", [], "conv-seek-99");
    assert.equal(seekRes.conversationId, "conv-seek-99");
    assert.equal(posted[0].url, "/api/learning-response");
    assert.equal(posted[0].payload.conversation_id, "conv-seek-99");
    assert.deepEqual(posted[0].payload.history, []);

    const geRes = await sendGeneralEmpathyMessage("I feel stressed", [], "conv-ge-88");
    assert.equal(geRes.conversationId, "conv-ge-88");
    assert.equal(posted[1].url, "/api/general-empathy-chat");
    assert.equal(posted[1].payload.conversation_id, "conv-ge-88");
    assert.deepEqual(posted[1].payload.history, []);

    await getLearningRecommendations([], "conv-ge-88");
    assert.equal(posted[2].url, "/api/general-empathy-chat/recommendations");
    assert.equal(posted[2].payload.conversation_id, "conv-ge-88");
  } finally {
    api.post = originalPost;
  }
});
