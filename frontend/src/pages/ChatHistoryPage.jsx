import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  MessageCircle,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteConversation,
  getLearningHistory,
  listConversations,
} from "../api/chatApi";
import useAuthStore from "../store/authStore";
import useChatStore from "../store/chatStore";
import LoadingSpinner from "../components/common/LoadingSpinner";
import {
  displayResponse,
  filterConversations,
  filterInteractions,
} from "../utils/chatHistory";
import "./ChatHistoryPage.css";

function dateInfo(timestamp, t) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return { key: "unknown", label: t("history.earlier") };

  const today = new Date();
  const dateKey = date.toLocaleDateString("en-CA");
  const todayKey = today.toLocaleDateString("en-CA");
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = yesterday.toLocaleDateString("en-CA");

  return {
    key: dateKey,
    label: dateKey === todayKey
      ? t("history.today")
      : dateKey === yesterdayKey
        ? t("history.yesterday")
        : date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
  };
}

function groupByDate(interactions, t) {
  return interactions.reduce((groups, interaction) => {
    const info = dateInfo(interaction.timestamp, t);
    if (!groups[info.key]) groups[info.key] = { ...info, items: [] };
    groups[info.key].items.push(interaction);
    return groups;
  }, {});
}

function formatTime(timestamp) {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export default function ChatHistoryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [conversations, setConversations] = useState([]);
  const [interactions, setInteractions] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      listConversations().catch(() => []),
      getLearningHistory().catch(() => []),
    ])
      .then(([convList, histList]) => {
        setConversations(Array.isArray(convList) ? convList : []);
        setInteractions(Array.isArray(histList) ? histList : []);
      })
      .catch((loadError) => setError(loadError.message || t("history.loadError")))
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => {
    if (!pendingDelete || isDeleting) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setPendingDelete(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pendingDelete, isDeleting]);

  const handleReopenConversation = (convId) => {
    if (!convId) return;
    navigate(`/chat?conversationId=${encodeURIComponent(convId)}`);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete?.conversation_id || isDeleting) return;
    const targetId = pendingDelete.conversation_id;
    setIsDeleting(true);
    setActionFeedback(null);

    try {
      await deleteConversation(targetId);
      setConversations((prev) =>
        prev.filter((conv) => conv.conversation_id !== targetId)
      );
      const chatState = useChatStore.getState();
      if (chatState.conversationId === targetId) {
        const firstName = user?.name?.trim()?.split(/\s+/)?.[0] || "there";
        chatState.startNewChat(firstName);
      }
      setPendingDelete(null);
      setActionFeedback({ type: "success", message: t("history.deleteSuccess") });
    } catch (deleteErr) {
      setActionFeedback({
        type: "error",
        message:
          deleteErr?.response?.data?.error ||
          deleteErr?.message ||
          t("history.deleteError"),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const trimmedQuery = searchQuery.trim();
  const hasConversations = conversations.length > 0;

  const filteredConversations = useMemo(
    () => filterConversations(conversations, searchQuery),
    [conversations, searchQuery]
  );

  const filteredInteractions = useMemo(
    () => filterInteractions(interactions, searchQuery),
    [interactions, searchQuery]
  );

  const dateGroups = Object.values(groupByDate(filteredInteractions, t));
  const totalCount = hasConversations ? conversations.length : interactions.length;
  const shownCount = hasConversations
    ? filteredConversations.length
    : filteredInteractions.length;

  return (
    <main className="history-page">
      <header className="history-header">
        <div className="history-heading">
          <span className="history-kicker"><MessageCircle size={15} /> {t("history.kicker")}</span>
          <h1>{t("history.title")}</h1>
          <p>{t("history.subtitle")}</p>
        </div>
        {!loading && !error && (
          <span className="history-count">
            {trimmedQuery
              ? t("history.filteredCount", { shown: shownCount, total: totalCount })
              : totalCount === 1
                ? t("history.countSingle", { count: totalCount })
                : t("history.countPlural", { count: totalCount })}
          </span>
        )}
      </header>

      {!loading && !error && totalCount > 0 && (
        <div className="history-controls">
          <div className="history-search">
            <Search size={17} className="history-search__icon" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("history.searchPlaceholder")}
              aria-label={t("history.searchLabel")}
              data-testid="history-search-input"
              className="history-search__input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label={t("history.clearSearch")}
                title={t("history.clearSearch")}
                data-testid="history-search-clear"
                className="history-search__clear"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {actionFeedback && (
        <div
          role="status"
          className={`history-feedback ${
            actionFeedback.type === "error"
              ? "history-feedback--error"
              : "history-feedback--success"
          }`}
        >
          <span>{actionFeedback.message}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            aria-label={t("history.cancel")}
            className="history-feedback__close"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {error && <p className="history-state history-state--error">{error}</p>}
      {loading && <p className="history-state"><LoadingSpinner label={t("history.loading")} /></p>}
      {!loading && !error && conversations.length === 0 && interactions.length === 0 && (
        <p className="history-state">{t("history.empty")}</p>
      )}

      {!loading && !error && totalCount > 0 && trimmedQuery && shownCount === 0 && (
        <div className="history-state">
          <p>{t("history.noSearchResults", { query: trimmedQuery })}</p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="history-clear-btn"
          >
            {t("history.clearSearch")}
          </button>
        </div>
      )}

      {!loading && !error && filteredConversations.length > 0 && (
        <section className="history-groups" aria-label="Saved conversations">
          <div className="history-list">
            {filteredConversations.map((conv) => (
              <div
                className="history-entry flex items-center justify-between gap-3 p-4"
                key={conv.conversation_id}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="history-question__icon"><MessageCircle size={17} /></span>
                    <strong className="truncate">{conv.title || t("history.newChat")}</strong>
                  </div>
                  {conv.last_message && (
                    <p className="mt-1 truncate text-xs text-gray-500">{conv.last_message}</p>
                  )}
                  <small className="text-xs text-gray-400">
                    {formatTime(conv.updated_at || conv.created_at)} · {(conv.message_count || 0) === 1 ? t("history.messageSingle", { count: conv.message_count || 0 }) : t("history.messagePlural", { count: conv.message_count || 0 })}
                  </small>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleReopenConversation(conv.conversation_id)}
                    data-testid={`reopen-conversation-${conv.conversation_id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-700 cursor-pointer"
                  >
                    <span>{t("history.reopen")}</span>
                    <ArrowUpRight size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(conv)}
                    aria-label={`${t("history.delete")} ${conv.title || t("history.newChat")}`}
                    title={t("history.delete")}
                    data-testid={`delete-conversation-${conv.conversation_id}`}
                    className="history-delete-btn"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {!loading && !error && !hasConversations && dateGroups.length > 0 && (
        <div className="history-groups">
          {dateGroups.map((group) => (
            <section className="history-group" key={group.key}>
              <div className="history-date"><CalendarDays size={17} /><h2>{group.label}</h2><span>{group.items.length}</span></div>
              <div className="history-list">
                {group.items.map((interaction, index) => (
                  <details className="history-entry" key={interaction._id || interaction.timestamp || `${interaction.question}-${index}`}>
                    <summary className="history-question">
                      <span className="history-question__icon"><MessageCircle size={17} /></span>
                      <span className="history-question__content"><strong>{interaction.question || t("history.untitled")}</strong><small>{formatTime(interaction.timestamp)}</small></span>
                      <ChevronDown className="history-question__chevron" size={19} />
                    </summary>
                    <div className="history-response"><span className="history-response__label">{t("history.empathyBuddy")}</span><p>{displayResponse(interaction.response, t("history.noResponse"))}</p></div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {pendingDelete && (
        <div
          className="history-modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!isDeleting) setPendingDelete(null);
          }}
        >
          <div
            className="history-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-delete-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="history-modal__icon" aria-hidden="true">
              <AlertTriangle size={22} />
            </div>
            <h2 id="history-delete-modal-title" className="history-modal__title">
              {t("history.deleteConfirmTitle")}
            </h2>
            <p className="history-modal__message">
              {t("history.deleteConfirmMessage", {
                title: pendingDelete.title || t("history.newChat"),
              })}
            </p>
            <div className="history-modal__actions">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={isDeleting}
                className="history-modal__cancel"
              >
                {t("history.cancel")}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                data-testid="confirm-delete-conversation"
                className="history-modal__confirm"
              >
                {isDeleting ? t("history.deleting") : t("history.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
