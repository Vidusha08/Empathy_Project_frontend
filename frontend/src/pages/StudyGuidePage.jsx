// src/pages/StudyGuidePage.jsx
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Lightbulb,
  MessageCircle,
  Search,
  Sparkles,
  HeartHandshake,
  HelpCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { getPdfFileUrl, getPdfStudyGuide } from "../api/pdfGuideApi";
import "./StudyGuidePage.css";

const FILTER_OPTIONS = [
  { id: "all", label: "All Sections" },
  { id: "content", label: "Core Concepts" },
  { id: "example", label: "Examples" },
  { id: "practice_activity", label: "Practice & Activities" },
  { id: "reflection", label: "Reflections" },
];

const CALLOUT_META = {
  example: { label: "Example", icon: Lightbulb },
  practice: { label: "Guided Practice", icon: HeartHandshake },
  activity: { label: "Activity", icon: Sparkles },
  reflection: { label: "Reflection Prompt", icon: HelpCircle },
  assessment: { label: "Quick Check", icon: ClipboardCheck },
};

function matchesFilter(nodeType, activeFilter) {
  if (activeFilter === "all") return true;
  if (activeFilter === "content") return nodeType === "content";
  if (activeFilter === "example") return nodeType === "example";
  if (activeFilter === "practice_activity") {
    return nodeType === "practice" || nodeType === "activity";
  }
  if (activeFilter === "reflection") {
    return nodeType === "reflection" || nodeType === "assessment";
  }
  return true;
}

function buildChapterSections(nodes, searchQuery, activeFilter) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const objectives = [];
  const rawSections = [];
  let currentSection = {
    id: "overview",
    title: "Chapter Overview",
    page: nodes[0]?.page || null,
    items: [],
  };

  for (const node of nodes) {
    const type = node?.type || "content";
    if (type === "chapter" || type === "objective_heading") {
      continue;
    }

    if (type === "learning_objective") {
      const text = (node.content || node.title || "").trim();
      if (text) objectives.push({ id: node.id, text, page: node.page });
      continue;
    }

    if (type === "topic") {
      if (currentSection.items.length > 0) {
        rawSections.push(currentSection);
      }
      currentSection = {
        id: node.id,
        title: (node.title || node.content || "Topic").trim(),
        page: node.page || null,
        items: [],
      };
      continue;
    }

    currentSection.items.push(node);
  }

  if (currentSection.items.length > 0) {
    rawSections.push(currentSection);
  }

  const filteredSections = rawSections
    .map((section) => {
      const topicMatchesQuery =
        !normalizedQuery || section.title.toLowerCase().includes(normalizedQuery);

      const items = section.items.filter((item) => {
        if (!matchesFilter(item.type, activeFilter)) return false;
        if (!normalizedQuery) return true;
        if (topicMatchesQuery) return true;
        const text = `${item.title || ""} ${item.content || ""}`.toLowerCase();
        return text.includes(normalizedQuery);
      });

      return { ...section, items };
    })
    .filter((section) => section.items.length > 0);

  return { objectives, sections: filteredSections };
}

export default function StudyGuidePage() {
  const { t } = useTranslation();
  const [guide, setGuide] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [viewMode, setViewMode] = useState("study"); // "study" | "pdf"
  const [pdfPage, setPdfPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");

  useEffect(() => {
    let active = true;
    async function loadGuide() {
      try {
        setLoading(true);
        setError("");
        const data = await getPdfStudyGuide();
        if (!active) return;
        setGuide(data);
        const firstChapter = data?.chapters?.[0];
        if (firstChapter) {
          setSelectedSkillId(firstChapter.skill_id);
          setPdfPage(firstChapter.page_start || 1);
        }
      } catch (err) {
        if (!active) return;
        setError(
          err?.response?.data?.error ||
            t("studyGuide.loadError")
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    loadGuide();
    return () => {
      active = false;
    };
  }, []);

  const chapters = useMemo(() => guide?.chapters || [], [guide]);
  const activeIndex = useMemo(
    () => chapters.findIndex((c) => c.skill_id === selectedSkillId),
    [chapters, selectedSkillId]
  );
  const activeChapter = activeIndex >= 0 ? chapters[activeIndex] : chapters[0] || null;

  const { objectives, sections } = useMemo(() => {
    if (!activeChapter) return { objectives: [], sections: [] };
    return buildChapterSections(activeChapter.nodes || [], searchQuery, activeFilter);
  }, [activeChapter, searchQuery, activeFilter]);

  const totalPdfPages = guide?.pdf_total_pages || guide?.total_pages || 44;
  const clampedPdfPage = Math.max(1, Math.min(pdfPage || 1, totalPdfPages));

  const handleSelectChapter = (chapter) => {
    setSelectedSkillId(chapter.skill_id);
    if (chapter.page_start) {
      setPdfPage(Math.max(1, Math.min(chapter.page_start, totalPdfPages)));
    }
    setSearchQuery("");
  };

  const handleOpenPdfAtPage = (page) => {
    setPdfPage(Math.max(1, Math.min(page || 1, totalPdfPages)));
    setViewMode("pdf");
  };

  const pdfViewerUrl = getPdfFileUrl(clampedPdfPage);

  if (loading) {
    return (
      <div className="study-guide-page">
        <div className="study-guide-empty">{t("studyGuide.loading")}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="study-guide-page">
        <div className="study-guide-empty">{error}</div>
      </div>
    );
  }

  return (
    <div className="study-guide-page">
      <header className="study-guide-header">
        <div>
          <span className="study-guide-header__eyebrow">
            <BookOpen size={14} />
            {t("studyGuide.eyebrow", { pages: totalPdfPages })}
          </span>
          <h1 className="study-guide-header__title">{t("studyGuide.title")}</h1>
          <p className="study-guide-header__subtitle">
            {t("studyGuide.subtitle")}
          </p>
        </div>

        <div className="study-guide-header__actions">
          <div className="study-guide-mode-toggle" role="tablist" aria-label="View mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "study"}
              className={`study-guide-mode-btn ${viewMode === "study" ? "is-active" : ""}`}
              onClick={() => setViewMode("study")}
            >
              <BookOpen size={16} />
              {t("studyGuide.easyStudyView")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "pdf"}
              className={`study-guide-mode-btn ${viewMode === "pdf" ? "is-active" : ""}`}
              onClick={() => setViewMode("pdf")}
            >
              <FileText size={16} />
              {t("studyGuide.originalPdf")}
            </button>
          </div>

          {activeChapter && (
            <Link
              to={`/chat?skill=${encodeURIComponent(activeChapter.skill_id)}`}
              className="study-guide-chat-btn"
            >
              <MessageCircle size={16} />
              {t("studyGuide.askAiTutor")}
            </Link>
          )}
        </div>
      </header>

      {/* Chapter Selector */}
      <nav className="study-guide-chapters" aria-label="PDF Chapters">
        {chapters.map((chapter, idx) => {
          const isActive = activeChapter?.skill_id === chapter.skill_id;
          const pageLabel =
            chapter.page_start && chapter.page_end
              ? t("studyGuide.pagesRange", { start: chapter.page_start, end: chapter.page_end })
              : t("studyGuide.pdfSection");
          return (
            <button
              key={chapter.skill_id}
              type="button"
              onClick={() => handleSelectChapter(chapter)}
              className={`study-guide-chapter-tab ${isActive ? "is-active" : ""}`}
            >
              <span className="study-guide-chapter-tab__meta">
                <span>{t("studyGuide.chapterLabel", { number: idx + 1 })}</span>
                <span>{pageLabel}</span>
              </span>
              <span className="study-guide-chapter-tab__title">{chapter.title}</span>
            </button>
          );
        })}
      </nav>

      {viewMode === "pdf" ? (
        <section className="study-guide-pdf-panel" aria-label="Original PDF Viewer">
          <div className="study-guide-pdf-bar">
            <span>
              {t("studyGuide.viewingPdf", { filename: guide?.pdf_filename || "New SEEK_Learning.pdf", page: clampedPdfPage, total: totalPdfPages })}
            </span>
            <a
              href={pdfViewerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="study-guide-chat-btn"
            >
              <ExternalLink size={15} />
              {t("studyGuide.openPdfNewTab")}
            </a>
          </div>
          {guide?.pdf_available ? (
            <iframe
              key={pdfViewerUrl}
              src={pdfViewerUrl}
              title="SEEK Learning Original PDF"
              className="study-guide-pdf-frame"
            />
          ) : (
            <div className="study-guide-empty">
              {t("studyGuide.pdfNotFound")}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Search and Section Type Filters */}
          <div className="study-guide-toolbar">
            <div className="study-guide-search">
              <Search size={16} className="study-guide-search__icon" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("studyGuide.searchPlaceholder")}
                className="study-guide-search__input"
                aria-label={t("studyGuide.searchAria")}
              />
            </div>

            <div className="study-guide-filters" role="group" aria-label="Filter sections">
              {FILTER_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setActiveFilter(option.id)}
                  className={`study-guide-filter-pill ${
                    activeFilter === option.id ? "is-active" : ""
                  }`}
                >
                  {t(`studyGuide.filters.${option.id}`, option.label)}
                </button>
              ))}
            </div>
          </div>

          {/* Learning Objectives Summary */}
          {objectives.length > 0 && activeFilter === "all" && !searchQuery.trim() && (
            <section className="study-guide-objectives" aria-label="What you will learn">
              <h2 className="study-guide-objectives__title">
                <CheckCircle2 size={20} />
                {t("studyGuide.whatYouWillLearn", { title: activeChapter?.title })}
              </h2>
              <ul className="study-guide-objectives__list">
                {objectives.map((obj) => (
                  <li key={obj.id}>{obj.text}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Topic Sections */}
          {sections.length === 0 ? (
            <div className="study-guide-empty">
              {t("studyGuide.emptySections")}
            </div>
          ) : (
            <div className="study-guide-sections">
              {sections.map((section) => (
                <article key={section.id} className="study-guide-topic-card">
                  <header className="study-guide-topic-card__header">
                    <h2 className="study-guide-topic-card__title">{section.title}</h2>
                    {section.page && (
                      <button
                        type="button"
                        onClick={() => handleOpenPdfAtPage(section.page)}
                        className="study-guide-page-btn"
                        title={t("studyGuide.pdfPageTitle", { page: section.page })}
                      >
                        <FileText size={13} />
                        {t("studyGuide.pdfPage", { page: section.page })}
                      </button>
                    )}
                  </header>

                  <div className="study-guide-topic-card__body">
                    {section.items.map((item) => {
                      const callout = CALLOUT_META[item.type];
                      const text = (item.content || item.title || "").trim();
                      if (!text) return null;

                      if (callout) {
                        const CalloutIcon = callout.icon;
                        return (
                          <div
                            key={item.id}
                            className={`study-guide-callout study-guide-callout--${item.type}`}
                          >
                            <div className="study-guide-callout__label">
                              <CalloutIcon size={14} />
                              {callout.label}
                              {item.page ? ` · Page ${item.page}` : ""}
                            </div>
                            <p className="study-guide-callout__text">{text}</p>
                          </div>
                        );
                      }

                      return (
                        <p key={item.id} className="study-guide-paragraph">
                          {text}
                        </p>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Previous / Next Chapter Navigation */}
          {chapters.length > 1 && (
            <div className="study-guide-footer-nav">
              <button
                type="button"
                className="study-guide-nav-btn"
                disabled={activeIndex <= 0}
                onClick={() => handleSelectChapter(chapters[activeIndex - 1])}
              >
                <ChevronLeft size={17} />
                {t("studyGuide.previousChapter")}
              </button>
              <button
                type="button"
                className="study-guide-nav-btn"
                disabled={activeIndex < 0 || activeIndex >= chapters.length - 1}
                onClick={() => handleSelectChapter(chapters[activeIndex + 1])}
              >
                {t("studyGuide.nextChapter")}
                <ChevronRight size={17} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
