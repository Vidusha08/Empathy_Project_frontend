// src/hooks/useChat.js
import { useCallback } from "react";
import useChatStore from "../store/chatStore";
import { sendMessage as sendChatMessage } from "../api/chatApi";

export function useChat() {
  const conversationId = useChatStore((state) => state.conversationId);
  const messages = useChatStore((state) => state.messages);
  const isLoading = useChatStore((state) => state.isLoading);
  const addMessage = useChatStore((state) => state.addMessage);
  const markMessageHandled = useChatStore((state) => state.markMessageHandled);
  const setLoading = useChatStore((state) => state.setLoading);
  const clearMessages = useChatStore((state) => state.clearMessages);
  const startNewChat = useChatStore((state) => state.startNewChat);
  const loadConversation = useChatStore((state) => state.loadConversation);
  const setGreetingName = useChatStore((state) => state.setGreetingName);

  const sendMessage = useCallback(
    async (text, answerStyle = "short", history = []) => {
      setLoading(true);
      try {
        const response = await sendChatMessage(text, answerStyle, history, conversationId);
        return response;
      } finally {
        setLoading(false);
      }
    },
    [conversationId, setLoading]
  );

  return {
    conversationId,
    messages,
    isLoading,
    addMessage,
    markMessageHandled,
    setLoading,
    clearMessages,
    startNewChat,
    loadConversation,
    setGreetingName,
    sendMessage,
  };
}

export default useChat;
