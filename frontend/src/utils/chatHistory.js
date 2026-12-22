export function displayResponse(response, fallback = "") {
  if (typeof response === "string") return response;
  if (Array.isArray(response)) {
    return response
      .map((step) =>
        typeof step === "string"
          ? step
          : step?.content || step?.text || JSON.stringify(step)
      )
      .join("\n\n");
  }
  if (response && typeof response === "object") {
    return (
      response.content ||
      response.text ||
      response.message ||
      JSON.stringify(response, null, 2)
    );
  }
  return fallback;
}

export function filterConversations(conversations, query) {
  if (!Array.isArray(conversations)) return [];
  const normalized = typeof query === "string" ? query.trim().toLowerCase() : "";
  if (!normalized) return conversations;

  return conversations.filter((conv) => {
    if (!conv || typeof conv !== "object") return false;
    const title = typeof conv.title === "string" ? conv.title.toLowerCase() : "";
    const lastMessage =
      typeof conv.last_message === "string" ? conv.last_message.toLowerCase() : "";
    const mode = typeof conv.mode === "string" ? conv.mode.toLowerCase() : "";
    return (
      title.includes(normalized) ||
      lastMessage.includes(normalized) ||
      mode.includes(normalized)
    );
  });
}

export function filterInteractions(interactions, query) {
  if (!Array.isArray(interactions)) return [];
  const normalized = typeof query === "string" ? query.trim().toLowerCase() : "";
  if (!normalized) return interactions;

  return interactions.filter((interaction) => {
    if (!interaction || typeof interaction !== "object") return false;
    const question =
      typeof interaction.question === "string"
        ? interaction.question.toLowerCase()
        : "";
    const responseText = displayResponse(interaction.response, "").toLowerCase();
    return question.includes(normalized) || responseText.includes(normalized);
  });
}
