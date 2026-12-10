import test from "node:test";
import assert from "node:assert/strict";
import { useChatStore } from "../store/chatStore.js";

test("useChatStore defaults answerStyle to short and persists Short/Long switches", () => {
  useChatStore.getState().clearMessages();
  assert.equal(useChatStore.getState().answerStyle, "short");

  useChatStore.getState().setAnswerStyle("long");
  assert.equal(useChatStore.getState().answerStyle, "long");

  useChatStore.getState().setAnswerStyle("short");
  assert.equal(useChatStore.getState().answerStyle, "short");
});

test("loadConversation restores persisted answerStyle from backend conversation metadata", () => {
  useChatStore.getState().clearMessages();
  useChatStore.getState().loadConversation("conv-long-1", [], "Student", "long");
  assert.equal(useChatStore.getState().answerStyle, "long");

  useChatStore.getState().loadConversation("conv-short-2", [], "Student", "short");
  assert.equal(useChatStore.getState().answerStyle, "short");
});

test("switching studentId or clearing messages resets answerStyle to short", () => {
  useChatStore.getState().clearMessages();
  useChatStore.getState().setStudentId("stu-a");
  useChatStore.getState().setAnswerStyle("long");
  assert.equal(useChatStore.getState().answerStyle, "long");

  useChatStore.getState().setStudentId("stu-b");
  assert.equal(useChatStore.getState().answerStyle, "short");

  useChatStore.getState().setAnswerStyle("long");
  useChatStore.getState().clearMessages();
  assert.equal(useChatStore.getState().answerStyle, "short");
});
