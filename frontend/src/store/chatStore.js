// src/store/chatStore.js
import { create } from "zustand";
import { persist } from "zustand/middleware";
 
const generateConversationId = () => {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `conv-${uuid}`;
  return `conv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const defaultGreeting = (name) =>
  `Hi ${name} 👋 I'm your Empathy Guide. How are you feeling today?`;

const getInitialMessages = (name = "there") => [
  {
    id: 1,
    role: "assistant",
    content: defaultGreeting(name),
    timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    emotion: "calm",
  },
];
 
const useChatStore = create(
  persist(
    (set) => ({
      conversationId: generateConversationId(),
      messages: getInitialMessages(),
      studentId: null,
      answerStyle: "short",
      isLoading: false,
      setAnswerStyle: (style) =>
        set({ answerStyle: style === "long" ? "long" : "short" }),
      setStudentId: (studentId) =>
        set((state) => {
          if (state.studentId && studentId && state.studentId !== studentId) {
            return {
              studentId,
              conversationId: generateConversationId(),
              messages: getInitialMessages(),
              answerStyle: "short",
            };
          }
          return { studentId };
        }),
      startNewChat: (name = "there", nextConversationId = null) => {
        const convId =
          typeof nextConversationId === "string" && nextConversationId.trim()
            ? nextConversationId.trim()
            : generateConversationId();
        set({
          conversationId: convId,
          messages: getInitialMessages(name || "there"),
          isLoading: false,
        });
        return convId;
      },
      loadConversation: (conversationId, restoredMessages = [], name = "there", savedAnswerStyle = null) => {
        const convId =
          typeof conversationId === "string" && conversationId.trim()
            ? conversationId.trim()
            : generateConversationId();
        set((state) => ({
          conversationId: convId,
          messages:
            Array.isArray(restoredMessages) && restoredMessages.length > 0
              ? restoredMessages
              : getInitialMessages(name || "there"),
          answerStyle:
            savedAnswerStyle === "short" || savedAnswerStyle === "long"
              ? savedAnswerStyle
              : state.answerStyle,
          isLoading: false,
        }));
        return convId;
      },
      addMessage: (msg) => set((state) => ({ messages: [...state.messages, msg] })),
      markMessageHandled: (messageId) =>
        set((state) => ({
          messages: state.messages.map((message) =>
            message.id === messageId ? { ...message, flowHandled: true } : message
          ),
        })),
      setLoading: (val) => set({ isLoading: val }),
      clearMessages: () =>
        set({
          conversationId: generateConversationId(),
          messages: getInitialMessages(),
          studentId: null,
          answerStyle: "short",
        }),
 
      // Swaps the placeholder greeting for a personalized one once the logged-in
      // user's name is available. Only touches message id 1 (the seeded greeting),
      // so it won't overwrite anything once a real conversation is underway.
      setGreetingName: (name) =>
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === 1 && m.role === "assistant"
              ? { ...m, content: defaultGreeting(name) }
              : m
          ),
        })),
    }),
    {
      name: "chat-storage",
      partialize: (state) => ({
        conversationId: state.conversationId,
        messages: state.messages,
        studentId: state.studentId,
        answerStyle: state.answerStyle,
      }),
    }
  )
);
 
export default useChatStore;
export { useChatStore, generateConversationId, getInitialMessages };
