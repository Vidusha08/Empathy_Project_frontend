// src/components/dashboard/AdminDashboard.jsx
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, CheckCircle2, Clock, RefreshCw, ShieldAlert } from "lucide-react";
import { getSafetyCases, resolveSafetyRestriction } from "../../api/chatApi";
import { useAuthStore } from "../../store/authStore";
import "./Dashboard.css";

function formatDateTime(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

function getResolutionBlocker(c, t) {
  if (c.restriction_active) return t("dashboard.admin.blockerActive");
  if (c.screening_required || !c.screening_completed) {
    return t("dashboard.admin.blockerScreening");
  }
  if (c.last_screening_tier === "red") {
    return t("dashboard.admin.blockerRed");
  }
  if (c.authorisation_status !== "pending") {
    return t("dashboard.admin.blockerStatus", { status: c.authorisation_status });
  }
  return null;
}

export default function AdminDashboard() {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const [cases, setCases] = useState([]);
  const [contactsConfigured, setContactsConfigured] = useState(true);
  const [includeResolved, setIncludeResolved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notesByStudent, setNotesByStudent] = useState({});
  const [resolvingId, setResolvingId] = useState(null);
  const [actionMessage, setActionMessage] = useState("");

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getSafetyCases(includeResolved);
      setCases(Array.isArray(data?.cases) ? data.cases : []);
      setContactsConfigured(data?.counsellor_contacts_configured !== false);
    } catch (err) {
      setError(err?.response?.data?.error || t("dashboard.admin.loadError"));
    } finally {
      setLoading(false);
    }
  }, [includeResolved, t]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  const handleResolve = async (studentId) => {
    setResolvingId(studentId);
    setError("");
    setActionMessage("");
    try {
      const notes = notesByStudent[studentId] || "";
      await resolveSafetyRestriction(studentId, notes);
      setActionMessage(t("dashboard.admin.resolveSuccess", { studentId }));
      await loadCases();
    } catch (err) {
      setError(err?.response?.data?.error || t("dashboard.admin.resolveError"));
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="admin-dashboard dashboard-page p-4 md:p-6 space-y-5">
      <header className="admin-dashboard__header dashboard-header flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="dashboard-eyebrow">{t("dashboard.admin.eyebrow")}</p>
          <h1 className="text-2xl font-bold text-gray-800">{t("dashboard.admin.welcome", { username: user?.username })}</h1>
          <p className="dashboard-subtitle">
            {t("dashboard.admin.subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
              className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            {t("dashboard.admin.showResolved")}
          </label>
          <button
            type="button"
            onClick={loadCases}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            {t("common.refresh")}
          </button>
        </div>
      </header>

      {!contactsConfigured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-2.5" role="alert">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-700" />
          <div>
            <strong>{t("dashboard.admin.contactsMissingTitle")}</strong> {t("dashboard.admin.contactsMissingBody")}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
          {error}
        </div>
      )}

      {actionMessage && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {loading && cases.length === 0 ? (
        <div className="dashboard-card p-6 text-sm text-gray-500">{t("dashboard.admin.loadingCases")}</div>
      ) : cases.length === 0 ? (
        <div className="dashboard-card p-6 text-sm text-gray-600">
          {t("dashboard.admin.emptyCases")}
        </div>
      ) : (
        <div className="space-y-4">
          {cases.map((c) => {
            const blocker = getResolutionBlocker(c, t);
            return (
              <section
                key={c.student_id}
                className="dashboard-card p-5 space-y-4 border border-gray-200/80 bg-white rounded-2xl shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldAlert size={18} className="text-indigo-600" />
                      <h2 className="text-base font-bold text-gray-900">
                        {c.username ? `${c.username} (${c.student_id})` : c.student_id}
                      </h2>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {t("dashboard.admin.activeRedFlags")} <strong>{c.qualifying_event_count}</strong> ·
                      {t("dashboard.admin.screeningCompleted")} <strong>{c.screening_completed ? t("common.yes") : t("common.no")}</strong>
                      {c.last_screening_tier ? ` ${t("dashboard.admin.tierLabel", { tier: c.last_screening_tier })}` : ""}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      c.restriction_active
                        ? "bg-amber-100 text-amber-800"
                        : c.authorisation_status === "pending"
                        ? "bg-indigo-100 text-indigo-800"
                        : c.authorisation_status === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    <Clock size={13} />
                    {c.restriction_active
                      ? t("dashboard.admin.status24h")
                      : c.screening_required
                      ? t("dashboard.admin.statusScreening")
                      : c.authorisation_status === "pending"
                      ? t("dashboard.admin.statusPending")
                      : c.authorisation_status === "approved"
                      ? t("dashboard.admin.statusApproved")
                      : t("dashboard.admin.statusMonitoring")}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-gray-50 rounded-xl p-3">
                  <div>
                    <span className="text-gray-500 block">{t("dashboard.admin.restrictionStarted")}</span>
                    <span className="font-medium text-gray-800">{formatDateTime(c.restriction_started_at)}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block">{t("dashboard.admin.restrictionExpires")}</span>
                    <span className="font-medium text-gray-800">{formatDateTime(c.restriction_expires_at)}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block">{t("dashboard.admin.resolvedAt")}</span>
                    <span className="font-medium text-gray-800">{formatDateTime(c.resolved_at)}</span>
                  </div>
                </div>

                {c.incidents?.length > 0 && (
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-gray-700">{t("dashboard.admin.incidentSummary")}</p>
                    <div className="flex flex-wrap gap-2">
                      {c.incidents.map((inc, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-gray-700"
                        >
                          {inc.risk_level} ({inc.category || "safety"}) · {formatDateTime(inc.created_at)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {c.screening_outcomes?.length > 0 && (
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-gray-700">{t("dashboard.admin.screeningOutcomes")}</p>
                    <div className="flex flex-wrap gap-2">
                      {c.screening_outcomes.map((out, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-indigo-800"
                        >
                          Tier: {out.tier}{out.acute ? " (acute)" : ""} · {formatDateTime(out.created_at)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {c.audit_history?.length > 0 && (
                  <details className="text-xs text-gray-600">
                    <summary className="cursor-pointer font-semibold text-gray-700">
                      {t("dashboard.admin.auditHistory", { count: c.audit_history.length })}
                    </summary>
                    <ul className="mt-2 space-y-1 pl-4 list-disc">
                      {c.audit_history.map((entry, idx) => (
                        <li key={idx}>
                          <strong>{entry.event}</strong> ({formatDateTime(entry.timestamp)}, actor: {entry.actor}) — {entry.details}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {c.authorisation_status === "pending" && (
                  <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                    <input
                      type="text"
                      value={notesByStudent[c.student_id] || ""}
                      onChange={(e) =>
                        setNotesByStudent((prev) => ({ ...prev, [c.student_id]: e.target.value }))
                      }
                      placeholder={t("dashboard.admin.notesPlaceholder")}
                      disabled={!c.can_resolve || resolvingId === c.student_id}
                      className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-800 focus:border-indigo-400 focus:outline-none disabled:bg-gray-50"
                    />
                    <button
                      type="button"
                      disabled={!c.can_resolve || resolvingId === c.student_id}
                      onClick={() => handleResolve(c.student_id)}
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                    >
                      {resolvingId === c.student_id ? t("dashboard.admin.authorising") : t("dashboard.admin.authoriseRestore")}
                    </button>
                  </div>
                )}
                {c.authorisation_status === "pending" && blocker && (
                  <p className="text-xs text-amber-700">{blocker}</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
