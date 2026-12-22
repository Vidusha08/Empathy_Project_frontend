// src/pages/SupportPage.jsx
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  Check,
  Copy,
  HelpCircle,
  History,
  LayoutDashboard,
  LifeBuoy,
  Lightbulb,
  MessageCircle,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import {
  CHAT_USAGE_TIPS,
  SUPPORT_SUGGESTED_QUESTIONS,
  USER_GUIDE_SECTIONS,
} from "../utils/supportData";
import "./SupportPage.css";

const GUIDE_ICONS = {
  dashboard: LayoutDashboard,
  chat: Sparkles,
  content: BookOpen,
  history: History,
  settings: Settings,
};

export default function SupportPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("all"); // "all" | "guide" | "questions"
  const tips = t("support.tips", { returnObjects: true }) || CHAT_USAGE_TIPS;
  const [selectedSkillId, setSelectedSkillId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  const filteredSkills = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return SUPPORT_SUGGESTED_QUESTIONS.filter(
      (skill) => selectedSkillId === "all" || skill.skillId === selectedSkillId
    )
      .map((skill) => {
        if (!query) return skill;
        const skillTitleMatches = skill.title.toLowerCase().includes(query);
        const objectives = skill.objectives
          .map((objective) => {
            const objectiveMatches = objective.title.toLowerCase().includes(query);
            const questions =
              skillTitleMatches || objectiveMatches
                ? objective.questions
                : objective.questions.filter((q) => q.toLowerCase().includes(query));
            return { ...objective, questions };
          })
          .filter((objective) => objective.questions.length > 0);
        return { ...skill, objectives };
      })
      .filter((skill) => skill.objectives.length > 0);
  }, [selectedSkillId, searchQuery]);

  const handleCopyQuestion = async (question, key) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(question);
      }
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? "" : current));
      }, 1800);
    } catch {
      setCopiedKey("");
    }
  };

  const showGuide = activeTab === "all" || activeTab === "guide";
  const showQuestions = activeTab === "all" || activeTab === "questions";

  return (
    <div className="support-page">
      <div className="support-page__inner">
        {/* Page Header */}
        <header className="support-header">
          <div>
            <p className="support-header__eyebrow">
              <LifeBuoy size={13} />
              {t("support.eyebrow")}
            </p>
            <h1 className="support-header__title">{t("support.title")}</h1>
            <p className="support-header__subtitle">
              {t("support.subtitle")}
            </p>
          </div>
          <div className="support-header__actions">
            <Link to="/chat" className="support-chat-btn">
              <MessageCircle size={16} />
              {t("support.openChat")}
            </Link>
          </div>
        </header>

        {/* Section Filter Tabs */}
        <div className="support-tabs" role="tablist" aria-label="Support sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            className={`support-tab ${activeTab === "all" ? "is-active" : ""}`}
            onClick={() => setActiveTab("all")}
          >
            <LifeBuoy size={15} />
            {t("support.tabs.overview")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "guide"}
            className={`support-tab ${activeTab === "guide" ? "is-active" : ""}`}
            onClick={() => setActiveTab("guide")}
          >
            <BookOpen size={15} />
            {t("support.tabs.guide")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "questions"}
            className={`support-tab ${activeTab === "questions" ? "is-active" : ""}`}
            onClick={() => setActiveTab("questions")}
          >
            <HelpCircle size={15} />
            {t("support.tabs.questions")}
          </button>
        </div>

        {/* User Guide Section */}
        {showGuide && (
          <>
            <section className="support-card" aria-labelledby="support-guide-title">
              <div className="support-card__heading">
                <span className="support-card__icon">
                  <BookOpen size={20} />
                </span>
                <div>
                  <h2 id="support-guide-title">{t("support.guideTitle")}</h2>
                  <p>{t("support.guideSubtitle")}</p>
                </div>
              </div>

              <div className="support-guide-grid">
                {USER_GUIDE_SECTIONS.map((section) => {
                  const Icon = GUIDE_ICONS[section.id] || BookOpen;
                  const steps = t(`support.guideSections.${section.id}.steps`, { returnObjects: true }) || section.steps;
                  return (
                    <article key={section.id} className="support-guide-item">
                      <div className="support-guide-item__top">
                        <span className="support-guide-item__badge">
                          <Icon size={17} />
                        </span>
                        <h3 className="support-guide-item__title">{t(`support.guideSections.${section.id}.title`, section.title)}</h3>
                      </div>
                      <p className="support-guide-item__summary">{t(`support.guideSections.${section.id}.summary`, section.summary)}</p>
                      <ul className="support-guide-item__list">
                        {steps.map((step, index) => (
                          <li key={index}>{step}</li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="support-card" aria-labelledby="support-tips-title">
              <div className="support-card__heading">
                <span className="support-card__icon">
                  <Lightbulb size={20} />
                </span>
                <div>
                  <h2 id="support-tips-title">{t("support.tipsTitle")}</h2>
                  <p>{t("support.tipsSubtitle")}</p>
                </div>
              </div>

              <ul className="support-tips-list">
                {tips.map((tip, index) => (
                  <li key={index} className="support-tip">
                    <Sparkles size={15} className="support-tip__dot" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {/* Suggested Questions Section */}
        {showQuestions && (
          <section className="support-card" aria-labelledby="support-questions-title">
            <div className="support-card__heading">
              <span className="support-card__icon">
                <HelpCircle size={20} />
              </span>
              <div>
                <h2 id="support-questions-title">{t("support.questionsTitle")}</h2>
                <p>
                  {t("support.questionsSubtitle")}
                </p>
              </div>
            </div>

            <div className="support-controls">
              <div className="support-search-wrap">
                <Search size={16} className="support-search-icon" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={t("support.searchPlaceholder")}
                  aria-label={t("support.searchAria")}
                  className="support-search-input"
                />
              </div>

              <div className="support-skill-pills" role="group" aria-label="Filter by skill">
                <button
                  type="button"
                  className={`support-skill-pill ${selectedSkillId === "all" ? "is-active" : ""}`}
                  onClick={() => setSelectedSkillId("all")}
                >
                  {t("support.allSkills")}
                </button>
                {SUPPORT_SUGGESTED_QUESTIONS.map((skill) => (
                  <button
                    key={skill.skillId}
                    type="button"
                    className={`support-skill-pill ${
                      selectedSkillId === skill.skillId ? "is-active" : ""
                    }`}
                    onClick={() => setSelectedSkillId(skill.skillId)}
                  >
                    {t("support.skillPrefix", { number: skill.number, title: skill.title })}
                  </button>
                ))}
              </div>
            </div>

            {filteredSkills.length === 0 ? (
              <p className="support-empty">
                {t("support.emptySearch", { query: searchQuery })}
              </p>
            ) : (
              <div className="support-skills-list">
                {filteredSkills.map((skill) => {
                  const questionCount = skill.objectives.reduce(
                    (sum, obj) => sum + obj.questions.length,
                    0
                  );
                  return (
                    <article key={skill.skillId} className="support-skill-block">
                      <div className="support-skill-block__header">
                        <div className="support-skill-block__title-wrap">
                          <span className="support-skill-block__num">{t("support.skillBadge", { number: skill.number })}</span>
                          <h3 className="support-skill-block__title">{skill.title}</h3>
                        </div>
                        <span className="support-skill-block__count">
                          {t("support.objectivesAndQuestions", { objectives: skill.objectives.length, questions: questionCount })}
                        </span>
                      </div>

                      <div className="support-objectives-grid">
                        {skill.objectives.map((objective, objIndex) => (
                          <div
                            key={`${skill.skillId}-obj-${objIndex}`}
                            className="support-objective-card"
                          >
                            <h4 className="support-objective-card__title">{objective.title}</h4>
                            <ul className="support-question-list">
                              {objective.questions.map((question, qIndex) => {
                                const key = `${skill.skillId}-${objIndex}-${qIndex}`;
                                const isCopied = copiedKey === key;
                                return (
                                  <li key={key} className="support-question-row">
                                    <p className="support-question-row__text">{question}</p>
                                    <button
                                      type="button"
                                      className={`support-copy-btn ${isCopied ? "is-copied" : ""}`}
                                      onClick={() => handleCopyQuestion(question, key)}
                                      title={t("support.copyQuestion")}
                                      aria-label={`${t("support.copyQuestion")}: ${question}`}
                                    >
                                      {isCopied ? <Check size={13} /> : <Copy size={13} />}
                                      <span>{isCopied ? t("common.copied") : t("common.copy")}</span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
