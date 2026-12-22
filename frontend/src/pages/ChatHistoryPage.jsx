import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, CalendarDays, ChevronDown, MessageCircle } from "lucide-react";
import { getLearningHistory, listConversations } from "../api/chatApi";
import LoadingSpinner from "../components/common/LoadingSpinner";
import "./ChatHistoryPage.css";

function displayResponse(response, fallback) {
  if (typeof response === "string") return response;
  if (Array.isArray(response)) {
    return response
      .map((step) => typeof step === "string" ? step : step?.content || step?.text || JSON.stringify(step))
      .join("\n\n");
  }
  if (response && typeof response === "object") {
    return response.content || response.text || response.message || JSON.stringify(response, null, 2);
  }
  return fallback;
}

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
  const [conversations, setConversations] = useState([]);
  const [interactions, setInteractions] = useState([]);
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

  const handleReopenConversation = (convId) => {
    if (!convId) return;
    navigate(`/chat?conversationId=${encodeURIComponent(convId)}`);
  };

  const dateGroups = Object.values(groupByDate(interactions, t));
  const totalCount = conversations.length > 0 ? conversations.length : interactions.length;

  return (
    <main className="history-page">
      <header className="history-header">
        <div className="history-heading">
          <span className="history-kicker"><MessageCircle size={15} /> {t("history.kicker")}</span>
          <h1>{t("history.title")}</h1>
          <p>{t("history.subtitle")}</p>
        </div>
        {!loading && !error && <span className="history-count">{totalCount === 1 ? t("history.countSingle", { count: totalCount }) : t("history.countPlural", { count: totalCount })}</span>}
      </header>

      {error && <p className="history-state history-state--error">{error}</p>}
      {loading && <p className="history-state"><LoadingSpinner label={t("history.loading")} /></p>}
      {!loading && !error && conversations.length === 0 && interactions.length === 0 && <p className="history-state">{t("history.empty")}</p>}

      {!loading && !error && conversations.length > 0 && (
        <section className="history-groups" aria-label="Saved conversations">
          <div className="history-list">
            {conversations.map((conv) => (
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
                <button
                  type="button"
                  onClick={() => handleReopenConversation(conv.conversation_id)}
                  data-testid={`reopen-conversation-${conv.conversation_id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-700 shrink-0 cursor-pointer"
                >
                  <span>{t("history.reopen")}</span>
                  <ArrowUpRight size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {!loading && !error && conversations.length === 0 && dateGroups.length > 0 && (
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
    </main>
  );
}