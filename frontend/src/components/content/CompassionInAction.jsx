import { useRef, useState } from "react";
import {
  CheckCircle2,
  GripVertical,
  HeartHandshake,
  HelpCircle,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import "./CompassionInAction.css";

const DEFAULT_STATEMENTS = [
  {
    id: "stmt_1",
    text: "You've missed three lectures. What's happening?",
    correct_component: "Noticing suffering",
  },
  {
    id: "stmt_2",
    text: "I'm sorry, Kasun. That's heavy.",
    correct_component: "Empathic concern",
  },
  {
    id: "stmt_3",
    text: "I can sit with you for an hour... Do you want me to come with you?",
    correct_component: "Sense of agency",
  },
];

const DEFAULT_COMPONENTS = [
  "Noticing suffering",
  "Empathic concern",
  "Sense of agency",
];

const DEFAULT_MCQ_OPTIONS = [
  { id: "A", text: "A reason to give in" },
  { id: "B", text: "Noticing a feeling without letting it decide the action" },
  { id: "C", text: "Proof she is unkind" },
  { id: "D", text: "Empathic distress" },
];

export function CompassionDragDropActivity({
  activity,
  completed,
  completing,
  onComplete,
}) {
  const statements = Array.isArray(activity?.statements) && activity.statements.length
    ? activity.statements
    : DEFAULT_STATEMENTS;
  const components = Array.isArray(activity?.components) && activity.components.length
    ? activity.components
    : DEFAULT_COMPONENTS;
  const activityId = activity?.item_id || activity?.activity_id || "activity_08_02";

  // Map: component -> statement.id
  const [placements, setPlacements] = useState({});
  const [activeStatementId, setActiveStatementId] = useState(null);
  const [dragOverComponent, setDragOverComponent] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const completionRequested = useRef(false);

  const statementById = Object.fromEntries(statements.map((s) => [s.id, s]));

  const isPlaced = (statementId) =>
    Object.values(placements).includes(statementId);

  const placedCount = Object.keys(placements).length;
  const allPlaced = placedCount === statements.length;

  const isComponentCorrect = (component) => {
    const stmtId = placements[component];
    if (!stmtId) return false;
    return statementById[stmtId]?.correct_component === component;
  };

  const allCorrect =
    allPlaced && components.every((component) => isComponentCorrect(component));

  const placeStatement = (statementId, targetComponent) => {
    if (!statementId || !targetComponent || submitted) return;
    setPlacements((prev) => {
      const next = { ...prev };
      // Remove from any previous drop zone so each statement lives in at most one zone.
      for (const [comp, existingId] of Object.entries(next)) {
        if (existingId === statementId) {
          delete next[comp];
        }
      }
      next[targetComponent] = statementId;
      return next;
    });
    setActiveStatementId(null);
    setDragOverComponent(null);
  };

  const removeStatementFromZone = (component) => {
    if (submitted) return;
    setPlacements((prev) => {
      const next = { ...prev };
      delete next[component];
      return next;
    });
  };

  const handleDragStart = (event, statementId) => {
    if (submitted) return;
    event.dataTransfer.setData("text/plain", statementId);
    event.dataTransfer.effectAllowed = "move";
    setActiveStatementId(statementId);
  };

  const handleDrop = (event, component) => {
    event.preventDefault();
    if (submitted) return;
    const droppedId = event.dataTransfer.getData("text/plain") || activeStatementId;
    placeStatement(droppedId, component);
  };

  // Touch drag-and-drop support for mobile/tablet
  const handleTouchStart = (statementId) => {
    if (submitted) return;
    setActiveStatementId(statementId);
  };

  const handleTouchMove = (event) => {
    if (submitted || !activeStatementId) return;
    const touch = event.touches?.[0];
    if (!touch) return;
    const element = document.elementFromPoint(touch.clientX, touch.clientY);
    const zoneEl = element?.closest?.("[data-drop-component]");
    setDragOverComponent(zoneEl ? zoneEl.getAttribute("data-drop-component") : null);
  };

  const handleTouchEnd = (event, statementId) => {
    if (submitted) return;
    const touch = event.changedTouches?.[0];
    if (touch) {
      const element = document.elementFromPoint(touch.clientX, touch.clientY);
      const zoneEl = element?.closest?.("[data-drop-component]");
      const targetComponent = zoneEl?.getAttribute("data-drop-component");
      if (targetComponent) {
        placeStatement(statementId, targetComponent);
        return;
      }
    }
    setDragOverComponent(null);
  };

  const handleSubmit = async () => {
    if (!allPlaced || submitted) return;
    setSubmitted(true);
    if (allCorrect && !completed && !completing && !completionRequested.current) {
      completionRequested.current = true;
      const saved = await onComplete(activityId, "activity");
      if (!saved) completionRequested.current = false;
    }
  };

  const handleTryAgain = () => {
    setPlacements({});
    setActiveStatementId(null);
    setDragOverComponent(null);
    setSubmitted(false);
  };

  const unplacedStatements = statements.filter((stmt) => !isPlaced(stmt.id));

  return (
    <div className="compassion-subcard" data-testid="compassion-drag-drop">
      <div className="compassion-subcard__header">
        <div className="compassion-subcard__title-group">
          <span className="compassion-subcard__badge">
            <Sparkles size={13} aria-hidden="true" />
            Activity 1
          </span>
          <h5 className="compassion-subcard__title">Drag and Drop</h5>
        </div>
        <span className={`status ${completed ? "status--done" : "status--pending"}`}>
          {completed ? "Completed" : "Not started"}
        </span>
      </div>

      <p className="compassion-subcard__prompt">
        {activity?.instructions ||
          "Drag each statement and match it with the correct component of compassion."}
      </p>
      <p className="compassion-subcard__hint">
        Drag a card into a component box below, or tap a card then tap a box to place it.
      </p>

      {unplacedStatements.length > 0 && (
        <div
          className="compassion-dnd__bank"
          aria-label="Draggable compassion statements"
        >
          {unplacedStatements.map((stmt) => {
            const isSelected = activeStatementId === stmt.id;
            return (
              <button
                key={stmt.id}
                type="button"
                className={`compassion-dnd__card ${isSelected ? "is-selected" : ""}`}
                draggable={!submitted}
                disabled={submitted}
                onDragStart={(e) => handleDragStart(e, stmt.id)}
                onDragEnd={() => {
                  setActiveStatementId(null);
                  setDragOverComponent(null);
                }}
                onTouchStart={() => handleTouchStart(stmt.id)}
                onTouchMove={handleTouchMove}
                onTouchEnd={(e) => handleTouchEnd(e, stmt.id)}
                onClick={() =>
                  !submitted &&
                  setActiveStatementId((prev) => (prev === stmt.id ? null : stmt.id))
                }
                aria-pressed={isSelected}
              >
                <GripVertical size={16} className="compassion-dnd__grip" aria-hidden="true" />
                <span>{stmt.text}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="compassion-dnd__zones" aria-label="Components of compassion drop zones">
        {components.map((component) => {
          const placedId = placements[component];
          const placedStmt = placedId ? statementById[placedId] : null;
          const zoneCorrect = submitted && isComponentCorrect(component);
          const zoneIncorrect = submitted && placedId && !zoneCorrect;
          const isReady = !submitted && Boolean(activeStatementId);
          const isOver = !submitted && dragOverComponent === component;

          return (
            <div
              key={component}
              data-drop-component={component}
              className={[
                "compassion-dnd__zone",
                isReady ? "is-ready" : "",
                isOver ? "is-over" : "",
                zoneCorrect ? "is-correct" : "",
                zoneIncorrect ? "is-incorrect" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onDragOver={(e) => {
                e.preventDefault();
                if (!submitted && dragOverComponent !== component) {
                  setDragOverComponent(component);
                }
              }}
              onDragLeave={() => {
                if (dragOverComponent === component) setDragOverComponent(null);
              }}
              onDrop={(e) => handleDrop(e, component)}
              onClick={() => {
                if (!submitted && activeStatementId) {
                  placeStatement(activeStatementId, component);
                }
              }}
              role="region"
              aria-label={`Drop zone for ${component}`}
            >
              <div className="compassion-dnd__zone-header">
                <h6 className="compassion-dnd__zone-title">{component}</h6>
                {zoneCorrect && <CheckCircle2 size={16} color="#16a34a" aria-hidden="true" />}
                {zoneIncorrect && <XCircle size={16} color="#ea580c" aria-hidden="true" />}
              </div>

              {placedStmt ? (
                <div className="compassion-dnd__placed-wrap">
                  <button
                    type="button"
                    className={`compassion-dnd__card ${
                      activeStatementId === placedStmt.id ? "is-selected" : ""
                    }`}
                    draggable={!submitted}
                    disabled={submitted}
                    onDragStart={(e) => handleDragStart(e, placedStmt.id)}
                    onDragEnd={() => {
                      setActiveStatementId(null);
                      setDragOverComponent(null);
                    }}
                    onTouchStart={() => handleTouchStart(placedStmt.id)}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={(e) => handleTouchEnd(e, placedStmt.id)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!submitted) {
                        setActiveStatementId((prev) =>
                          prev === placedStmt.id ? null : placedStmt.id
                        );
                      }
                    }}
                  >
                    <GripVertical size={16} className="compassion-dnd__grip" aria-hidden="true" />
                    <span>{placedStmt.text}</span>
                  </button>
                  {!submitted && (
                    <button
                      type="button"
                      className="compassion-dnd__remove"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeStatementFromZone(component);
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ) : (
                <p className="compassion-dnd__placeholder">
                  {activeStatementId
                    ? "Tap or drop here to place statement"
                    : "Drop matching statement here"}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {submitted && (
        <>
          <div
            className={`compassion-feedback ${allCorrect ? "is-correct" : "is-incorrect"}`}
            role="status"
          >
            {allCorrect ? (
              <CheckCircle2 size={18} aria-hidden="true" />
            ) : (
              <XCircle size={18} aria-hidden="true" />
            )}
            <div className="compassion-feedback__body">
              <strong>
                {allCorrect
                  ? "Well done! All three matches are correct."
                  : "Not quite right yet. Review the correct matches below and try again."}
              </strong>
              <p>
                {allCorrect
                  ? "You accurately connected noticing suffering, empathic concern, and a sense of agency."
                  : "Each statement reflects a distinct step in moving from awareness to compassionate action."}
              </p>
            </div>
          </div>

          <div className="compassion-dnd__answer-key" aria-label="Correct matching answers">
            <h6>Correct Matches</h6>
            {statements.map((stmt) => (
              <div className="compassion-dnd__answer-row" key={stmt.id}>
                <strong>{stmt.correct_component}:</strong>
                <span>“{stmt.text}”</span>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="compassion-actions">
        <span className="compassion-subcard__hint">
          {submitted
            ? allCorrect
              ? completed
                ? "Progress saved for Skill 8"
                : completing
                  ? "Saving progress..."
                  : "Completed"
              : "Click Try Again to adjust your matches"
            : `${placedCount} of ${statements.length} statements placed`}
        </span>

        <div className="compassion-actions__buttons">
          {!submitted ? (
            <button
              type="button"
              className="compassion-btn compassion-btn--primary"
              onClick={handleSubmit}
              disabled={!allPlaced || completing}
            >
              Submit Answers
            </button>
          ) : (
            <button
              type="button"
              className="compassion-btn compassion-btn--secondary"
              onClick={handleTryAgain}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Try Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function CompassionMcqActivity({
  activity,
  completed,
  completing,
  onComplete,
}) {
  const options = Array.isArray(activity?.options) && activity.options.length
    ? activity.options
    : DEFAULT_MCQ_OPTIONS;
  const bestAnswer = activity?.best_answer || "B";
  const feedback = activity?.feedback || {
    correct:
      "Correct! Tharushi notices her feeling of guilt, but she does not allow it to control her decision. Instead, she chooses a response based on her values while maintaining a kind and firm boundary.",
    incorrect:
      "Not quite. Feeling guilty does not mean you must change your decision. Tharushi recognises her emotion and chooses how to respond thoughtfully.",
  };
  const activityId = activity?.item_id || activity?.activity_id || "activity_08_03";

  const [selectedOption, setSelectedOption] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const completionRequested = useRef(false);

  const isCorrect = selectedOption === bestAnswer;

  const handleSubmit = async () => {
    if (!selectedOption || submitted) return;
    setSubmitted(true);
    if (isCorrect && !completed && !completing && !completionRequested.current) {
      completionRequested.current = true;
      const saved = await onComplete(activityId, "activity");
      if (!saved) completionRequested.current = false;
    }
  };

  const handleTryAgain = () => {
    setSelectedOption(null);
    setSubmitted(false);
  };

  return (
    <div className="compassion-subcard" data-testid="compassion-mcq">
      <div className="compassion-subcard__header">
        <div className="compassion-subcard__title-group">
          <span className="compassion-subcard__badge">
            <HelpCircle size={13} aria-hidden="true" />
            Activity 2
          </span>
          <h5 className="compassion-subcard__title">Multiple Choice Question</h5>
        </div>
        <span className={`status ${completed ? "status--done" : "status--pending"}`}>
          {completed ? "Completed" : "Not started"}
        </span>
      </div>

      <p className="compassion-subcard__prompt">
        {activity?.question ||
          'Tharushi\'s thought at the beginning, "I feel guilty saying no," is an example of:'}
      </p>

      <div className="compassion-mcq__options" role="radiogroup" aria-label="Answer options">
        {options.map((opt) => {
          const optId = opt.id || opt.key;
          const optText = opt.text || opt.label || opt;
          const isSelected = selectedOption === optId;
          const showAsCorrect = submitted && optId === bestAnswer;
          const showAsIncorrect = submitted && isSelected && optId !== bestAnswer;

          return (
            <button
              key={optId}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={submitted}
              className={[
                "compassion-mcq__option",
                isSelected ? "is-selected" : "",
                showAsCorrect ? "is-correct" : "",
                showAsIncorrect ? "is-incorrect" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => !submitted && setSelectedOption(optId)}
            >
              <span className="compassion-mcq__option-main">
                <span className="compassion-mcq__key">{optId}</span>
                <span>{optText}</span>
              </span>
              {showAsCorrect && <CheckCircle2 size={18} color="#16a34a" aria-hidden="true" />}
              {showAsIncorrect && <XCircle size={18} color="#ea580c" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {submitted && (
        <div
          className={`compassion-feedback ${isCorrect ? "is-correct" : "is-incorrect"}`}
          role="status"
        >
          {isCorrect ? (
            <CheckCircle2 size={18} aria-hidden="true" />
          ) : (
            <XCircle size={18} aria-hidden="true" />
          )}
          <div className="compassion-feedback__body">
            <strong>{isCorrect ? "Correct!" : "Not quite"}</strong>
            <p>{isCorrect ? feedback.correct : feedback.incorrect}</p>
          </div>
        </div>
      )}

      <div className="compassion-actions">
        <span className="compassion-subcard__hint">
          {submitted
            ? isCorrect
              ? completed
                ? "Progress saved for Skill 8"
                : completing
                  ? "Saving progress..."
                  : "Completed"
              : "Review the highlighted answer and try again"
            : "Select one option and submit your answer"}
        </span>

        <div className="compassion-actions__buttons">
          {!submitted ? (
            <button
              type="button"
              className="compassion-btn compassion-btn--primary"
              onClick={handleSubmit}
              disabled={!selectedOption || completing}
            >
              Submit Answer
            </button>
          ) : (
            <button
              type="button"
              className="compassion-btn compassion-btn--secondary"
              onClick={handleTryAgain}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Try Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CompassionInActionSection({
  dragDropActivity,
  mcqActivity,
  completedIds,
  completingId,
  onComplete,
}) {
  const dragDropId = dragDropActivity?.item_id || "activity_08_02";
  const mcqId = mcqActivity?.item_id || "activity_08_03";
  const dragDropDone = completedIds?.has(dragDropId) || false;
  const mcqDone = completedIds?.has(mcqId) || false;
  const completedCount = (dragDropDone ? 1 : 0) + (mcqDone ? 1 : 0);

  return (
    <section
      className="compassion-activity-section"
      aria-label="Understanding Compassion in Action"
    >
      <header className="compassion-activity-section__header">
        <div>
          <p className="compassion-activity-section__eyebrow">Interactive Activity</p>
          <div className="compassion-activity-section__title-row">
            <span className="compassion-activity-section__icon" aria-hidden="true">
              <HeartHandshake size={20} />
            </span>
            <h4>Understanding Compassion in Action</h4>
          </div>
          <p className="compassion-activity-section__subtitle">
            Learn how to recognise suffering, show empathic concern, and take compassionate
            action while maintaining healthy boundaries.
          </p>
        </div>
        <span
          className={`compassion-activity-section__progress-pill ${
            completedCount === 2 ? "is-all-done" : ""
          }`}
        >
          {completedCount === 2 && <CheckCircle2 size={14} aria-hidden="true" />}
          {completedCount} of 2 completed
        </span>
      </header>

      {dragDropActivity && (
        <CompassionDragDropActivity
          activity={dragDropActivity}
          completed={dragDropDone}
          completing={completingId === dragDropId}
          onComplete={onComplete}
        />
      )}

      {mcqActivity && (
        <CompassionMcqActivity
          activity={mcqActivity}
          completed={mcqDone}
          completing={completingId === mcqId}
          onComplete={onComplete}
        />
      )}
    </section>
  );
}
