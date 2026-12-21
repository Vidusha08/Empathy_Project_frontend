import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SENSATION_CATEGORIES,
  getGuidedPracticeValidation,
} from "../../utils/embeddedActivityMeta";

const listOf = (value) => (Array.isArray(value) ? value : []);

const idOf = (item) =>
  typeof item === "string"
    ? item
    : item?.skill_id ||
      item?.chapter_id ||
      item?.activity_id ||
      item?.video_id ||
      item?.quiz_id ||
      item?.item_id ||
      item?.objective_id ||
      item?.id ||
      item?.activityId ||
      item?.videoId ||
      item?.quizId ||
      item?.objectiveId;

export function SensationActivity({ activity, completed, completing, onComplete }) {
  const sensations = listOf(activity.sensations);
  const categories = listOf(activity.categories).length
    ? activity.categories
    : DEFAULT_SENSATION_CATEGORIES;
  const [placements, setPlacements] = useState({});
  const [draggedSensation, setDraggedSensation] = useState(null);
  const [reflection, setReflection] = useState("");

  const placedCount = sensations.filter((sensation) => placements[sensation]).length;
  const canFinish = placedCount === sensations.length && sensations.length > 0;

  const placeSensation = (sensation, category) => {
    if (!sensation) return;
    setPlacements((current) => ({ ...current, [sensation]: category }));
    setDraggedSensation(null);
  };

  const handleDrop = (event, category) => {
    event.preventDefault();
    placeSensation(event.dataTransfer.getData("text/plain") || draggedSensation, category);
  };

  const finishActivity = async () => {
    if (!canFinish || completed || completing) return;
    await onComplete(idOf(activity), "activity", { placements, reflection });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>
      {!completed && (
        <div className="sensation-activity__items" aria-label="Sensations to categorize">
          {sensations
            .filter((sensation) => !placements[sensation])
            .map((sensation) => (
              <button
                type="button"
                className={`sensation-card ${draggedSensation === sensation ? "is-dragging" : ""}`}
                key={sensation}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", sensation);
                  setDraggedSensation(sensation);
                }}
                onDragEnd={() => setDraggedSensation(null)}
                onClick={() => setDraggedSensation(sensation)}
                aria-pressed={draggedSensation === sensation}
              >
                {sensation}
              </button>
            ))}
        </div>
      )}
      <div className="sensation-activity__categories" aria-label="Sensation categories">
        {categories.map((category) => (
          <div
            className={`sensation-drop-zone ${draggedSensation ? "is-ready" : ""}`}
            key={category}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => handleDrop(event, category)}
            onClick={() => draggedSensation && !completed && placeSensation(draggedSensation, category)}
          >
            <h5>{category}</h5>
            <div className="sensation-drop-zone__items">
              {sensations
                .filter((sensation) => placements[sensation] === category)
                .map((sensation) => (
                  <button
                    type="button"
                    className="sensation-card sensation-card--placed"
                    draggable={!completed}
                    key={sensation}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", sensation);
                      setDraggedSensation(sensation);
                    }}
                    onDragEnd={() => setDraggedSensation(null)}
                    onClick={() => !completed && setDraggedSensation(sensation)}
                  >
                    {sensation}
                  </button>
                ))}
              {!sensations.some((sensation) => placements[sensation] === category) && (
                <span className="sensation-drop-zone__hint">Drop sensations here</span>
              )}
            </div>
          </div>
        ))}
      </div>
      {canFinish && !completed && (
        <div className="sensation-activity__reflection">
          <h5>Reflection</h5>
          <label htmlFor={`${idOf(activity)}-reflection`}>{activity.reflection}</label>
          <textarea
            id={`${idOf(activity)}-reflection`}
            value={reflection}
            onChange={(event) => setReflection(event.target.value)}
            rows="3"
            placeholder="Write a short response (optional)"
          />
        </div>
      )}
      <div className="sensation-activity__completion">
        <span>
          {completed
            ? "Activity completed"
            : `${placedCount} of ${sensations.length} sensations categorized`}
        </span>
        {!completed && (
          <button
            type="button"
            className="mini-button"
            onClick={finishActivity}
            disabled={!canFinish || completing}
          >
            {completing ? "Saving..." : "Finish Activity"}
          </button>
        )}
      </div>
    </div>
  );
}

export function ScenarioChoiceActivity({ activity, completed, completing, onComplete }) {
  const scenarios = listOf(activity.scenarios);
  const isMulti = scenarios.length > 0;
  const activeScenarios = isMulti
    ? scenarios
    : [
        {
          id: "single",
          scenario: activity.scenario,
          options: listOf(activity.options),
          best_answer: activity.best_answer || activity.bestAnswer || "",
          feedback: activity.feedback || {},
        },
      ];

  const [stepIndex, setStepIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [checkedSteps, setCheckedSteps] = useState({});

  const current = activeScenarios[stepIndex] || activeScenarios[0];
  const currentKey = current?.id || String(stepIndex);
  const selectedOption = selectedOptions[currentKey] || null;
  const checked = Boolean(checkedSteps[currentKey]);

  const options = listOf(current?.options);
  const bestAnswer = current?.best_answer || current?.bestAnswer || "";
  const feedback = current?.feedback || {};
  const isCorrect = selectedOption === bestAnswer;
  const allChecked = activeScenarios.every((s, idx) => Boolean(checkedSteps[s?.id || String(idx)]));
  const allCorrect = allChecked && activeScenarios.every(
    (scenario, idx) => selectedOptions[scenario?.id || String(idx)] === (scenario?.best_answer || scenario?.bestAnswer || ""),
  );

  const checkAnswer = () => {
    if (!selectedOption || checked) return;
    setCheckedSteps((prev) => ({ ...prev, [currentKey]: true }));
  };

  const finishActivity = async () => {
    if (!allCorrect || completed || completing) return;
    await onComplete(idOf(activity), "activity", {
      selectedOption: isMulti ? undefined : selectedOption,
      selectedOptions: isMulti ? selectedOptions : undefined,
    });
  };

  const stepLabel = activity.question_label || "Situation";
  const stepLabelLower = stepLabel.toLowerCase();

  return (
    <div className="scenario-choice-activity">
      <p className="scenario-choice-activity__instructions">{activity.instructions}</p>
      {isMulti && !completed && (
        <p className="scenario-choice-activity__progress" style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "8px" }}>
          {stepLabel} {stepIndex + 1} of {activeScenarios.length}
        </p>
      )}
      {!completed && (
        <div className="scenario-choice-activity__scenario">
          <span className="scenario-choice-activity__label">{stepLabel}</span>
          <p>{current?.scenario}</p>
        </div>
      )}
      {!completed && (
        <div className="scenario-choice-activity__options" aria-label="Answer choices">
          {options.map((option) => {
            const optionId = option?.id || option?.key || option?.label;
            const optionText = option?.text || option?.value || option;
            return (
              <button
                type="button"
                className={`scenario-choice-card ${selectedOption === optionId ? "is-selected" : ""}`}
                key={optionId}
                onClick={() =>
                  !checked && setSelectedOptions((prev) => ({ ...prev, [currentKey]: optionId }))
                }
                disabled={checked}
                aria-pressed={selectedOption === optionId}
              >
                <span className="scenario-choice-card__key">{optionId}</span>
                <span>{optionText}</span>
              </button>
            );
          })}
        </div>
      )}
      {!completed && (
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="mini-button"
            onClick={checkAnswer}
            disabled={!selectedOption || checked}
          >
            Check Answer
          </button>
          {isMulti && checked && stepIndex < activeScenarios.length - 1 && (
            <button
              type="button"
              className="mini-button"
              onClick={() => setStepIndex((prev) => prev + 1)}
            >
              Next {stepLabel} →
            </button>
          )}
          {allChecked && !allCorrect && (
            <button
              type="button"
              className="mini-button"
              onClick={() => {
                setSelectedOptions({});
                setCheckedSteps({});
                setStepIndex(0);
              }}
            >
              Try Again
            </button>
          )}
        </div>
      )}
      {checked && !completed && (
        <div
          className={`scenario-choice-feedback ${isCorrect ? "is-correct" : "is-incorrect"}`}
          role="status"
        >
          <strong>{isCorrect ? "Correct" : "Feedback"}</strong>
          <p>{feedback[selectedOption] || feedback[isCorrect ? "correct" : "incorrect"]}</p>
        </div>
      )}
      <div className="scenario-choice-activity__completion">
        <span>
          {completed
            ? "Activity completed"
            : allChecked
              ? allCorrect
                ? `All ${stepLabelLower}s correct`
                : `Review your ${stepLabelLower}s and try again`
              : "Choose an answer to continue"}
        </span>
        {!completed && allCorrect && (
          <button
            type="button"
            className="mini-button"
            onClick={finishActivity}
            disabled={completing}
          >
            {completing ? "Saving..." : "Finish Activity"}
          </button>
        )}
      </div>
    </div>
  );
}

export function MultiBucketDragDropActivity({ activity, completed, completing, onComplete }) {
  const items = listOf(activity.items);
  const buckets = listOf(activity.buckets);
  const selfCategorize = Boolean(activity.self_categorize);
  const [placements, setPlacements] = useState({});
  const [activeId, setActiveId] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  const isItemCorrect = (item, bucket) => {
    if (selfCategorize) return true;
    if (Array.isArray(item.accepted_buckets) && item.accepted_buckets.length > 0) {
      return item.accepted_buckets.includes(bucket);
    }
    return item.correct_bucket === bucket;
  };

  const placedCount = items.filter((item) => placements[item.id]).length;
  const allPlaced = items.length > 0 && placedCount === items.length;
  const correctCount = selfCategorize
    ? placedCount
    : items.filter((item) => isItemCorrect(item, placements[item.id])).length;
  const allCorrect = allPlaced && (selfCategorize || correctCount === items.length);

  const placeItem = (itemId, bucket) => {
    if (!itemId || !bucket || submitted || completed) return;
    setPlacements((prev) => ({ ...prev, [itemId]: bucket }));
    setActiveId(null);
  };

  const handleSubmit = async () => {
    if (!allPlaced || submitted || completed) return;
    setSubmitted(true);
    if (allCorrect && !completing) {
      await onComplete(idOf(activity), "activity", { placements });
    }
  };

  const handleRetry = () => {
    setPlacements({});
    setActiveId(null);
    setSubmitted(false);
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>
      {!completed && (
        <div className="sensation-activity__items" aria-label="Items to sort">
          {items
            .filter((item) => !placements[item.id])
            .map((item) => (
              <button
                type="button"
                key={item.id}
                className={`sensation-card ${activeId === item.id ? "is-dragging" : ""}`}
                draggable={!submitted}
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", item.id);
                  setActiveId(item.id);
                }}
                onDragEnd={() => setActiveId(null)}
                onClick={() => !submitted && setActiveId(item.id)}
                aria-pressed={activeId === item.id}
              >
                {item.text}
              </button>
            ))}
        </div>
      )}

      <div className="sensation-activity__categories" aria-label="Sorting buckets">
        {buckets.map((bucket) => (
          <div
            key={bucket}
            className={`sensation-drop-zone ${activeId ? "is-ready" : ""}`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              placeItem(e.dataTransfer.getData("text/plain") || activeId, bucket);
            }}
            onClick={() => activeId && !submitted && !completed && placeItem(activeId, bucket)}
          >
            <h5>{bucket}</h5>
            <div className="sensation-drop-zone__items">
              {items
                .filter((item) => placements[item.id] === bucket)
                .map((item) => {
                  const isRight = isItemCorrect(item, bucket);
                  const expectedLabel = Array.isArray(item.accepted_buckets) && item.accepted_buckets.length > 0
                    ? item.accepted_buckets.join(" / ")
                    : item.correct_bucket;
                  return (
                    <div key={item.id} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <button
                        type="button"
                        className="sensation-card sensation-card--placed"
                        disabled={submitted || completed}
                        onClick={() => !submitted && !completed && setActiveId(item.id)}
                      >
                        {item.text}
                      </button>
                      {submitted && item.reason && (
                        <small style={{ color: isRight ? "#166534" : "#991b1b" }}>
                          {isRight ? "✓ " : `✗ (${expectedLabel}) `}
                          {item.reason}
                        </small>
                      )}
                    </div>
                  );
                })}
              {!items.some((item) => placements[item.id] === bucket) && (
                <span className="sensation-drop-zone__hint">Click or drop item here</span>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="sensation-activity__completion">
        <span>
          {completed
            ? "Activity completed"
            : submitted
              ? selfCategorize
                ? "Tools categorized and saved"
                : `${correctCount} of ${items.length} correct`
              : `${placedCount} of ${items.length} items placed`}
        </span>
        {!completed && !submitted && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={!allPlaced || completing}
          >
            {completing ? "Saving..." : "Submit Answers"}
          </button>
        )}
        {!completed && submitted && !allCorrect && (
          <button type="button" className="mini-button" onClick={handleRetry}>
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}

export function BodyMapSensationActivity({ activity, completed, completing, onComplete }) {
  const bodyParts = listOf(activity.body_parts);
  const sensations = listOf(activity.sensations);
  const [selectedParts, setSelectedParts] = useState([]);
  const [selectedSensations, setSelectedSensations] = useState([]);

  const toggle = (list, setList, value) => {
    if (completed) return;
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const stepsDone = (selectedParts.length > 0 ? 1 : 0) + (selectedSensations.length > 0 ? 1 : 0);
  const canFinish = selectedParts.length > 0 && selectedSensations.length > 0;
  const progressStatus = completed
    ? "2 of 2 steps completed"
    : stepsDone === 0
      ? "0 of 2 steps selected — choose at least one body part and one physical sensation"
      : stepsDone === 1
        ? `1 of 2 steps selected — ${selectedParts.length > 0 ? "now select at least one physical sensation" : "now select at least one body part"}`
        : `Ready to submit (${selectedParts.length} body area(s), ${selectedSensations.length} sensation(s) selected)`;

  const handleSubmit = async () => {
    if (!canFinish || completed || completing) return;
    await onComplete(idOf(activity), "activity", {
      body_parts: selectedParts,
      sensations: selectedSensations,
    });
  };

  return (
    <div className="scenario-choice-activity">
      <div className="scenario-choice-activity__scenario">
        <span className="scenario-choice-activity__label">Scenario</span>
        <p>{activity.scenario}</p>
      </div>
      <p className="scenario-choice-activity__instructions">{activity.instructions}</p>

      {!completed && (
        <>
          <div style={{ marginBottom: "10px" }}>
            <strong>1. Where in your body did you feel it?</strong>
            <div className="sensation-activity__items" style={{ marginTop: "6px" }}>
              {bodyParts.map((part) => (
                <button
                  type="button"
                  key={part}
                  className={`sensation-card ${selectedParts.includes(part) ? "is-dragging" : ""}`}
                  aria-pressed={selectedParts.includes(part)}
                  onClick={() => toggle(selectedParts, setSelectedParts, part)}
                >
                  {part}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: "10px" }}>
            <strong>2. Which sensations resonated with you?</strong>
            <div className="sensation-activity__items" style={{ marginTop: "6px" }}>
              {sensations.map((s) => (
                <button
                  type="button"
                  key={s}
                  className={`sensation-card ${selectedSensations.includes(s) ? "is-dragging" : ""}`}
                  aria-pressed={selectedSensations.includes(s)}
                  onClick={() => toggle(selectedSensations, setSelectedSensations, s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {activity.example_note && (
        <p style={{ fontSize: "0.9rem", opacity: 0.9 }}>{activity.example_note}</p>
      )}

      {completed && (
        <div className="scenario-choice-feedback is-correct" role="status">
          <strong>{activity.completion_feedback?.heading || "Great job noticing your body's signals!"}</strong>
          <p>
            Before an important event like your viva voce, your body may respond to nervousness or anticipation in different ways.
          </p>
          <p>
            You may notice changes in your heart rate, breathing, muscle tension, stomach, or hands. Recognizing these physical sensations is an important first step towards understanding your body's responses.
          </p>
          <p>
            <strong>
              {activity.completion_feedback?.takeaway || "Remember: Everyone experiences these sensations differently. Take a moment to notice what your body is telling you."}
            </strong>
          </p>
        </div>
      )}

      <div className="sensation-activity__completion">
        <span>{progressStatus}</span>
        {!completed && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={!canFinish || completing}
          >
            {completing ? "Saving..." : "Finish Activity"}
          </button>
        )}
      </div>
    </div>
  );
}

export function GuidedPracticeStepsActivity({ activity, completed, completing, onComplete }) {
  const steps = listOf(activity.steps);
  const prompts = listOf(activity.prompts);
  const [checkedSteps, setCheckedSteps] = useState({});
  const [responses, setResponses] = useState({});

  const { canSubmit, guidance } = getGuidedPracticeValidation(activity, checkedSteps, responses);

  const labelOf = (entry) =>
    typeof entry === "string"
      ? entry
      : entry?.prompt || entry?.text || entry?.step || entry?.label || "";

  const isOptionalItem = (entry, text) =>
    (typeof entry === "object" && (entry?.optional === true || entry?.required === false))
    || /\boptional\b/i.test(text);

  const handleSubmit = async () => {
    if (!canSubmit || completed || completing) return;
    await onComplete(idOf(activity), "activity", {
      checkedSteps,
      completedSteps: steps.map((step, idx) => ({
        step: labelOf(step),
        checked: Boolean(checkedSteps[idx]),
      })),
      responses,
    });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>
      {steps.length > 0 && (
        <div
          className="guided-practice-steps__list"
          style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "12px" }}
        >
          {steps.map((step, idx) => {
            const stepLabel = labelOf(step);
            const isOpt = isOptionalItem(step, stepLabel);
            const isChecked = completed || Boolean(checkedSteps[idx]);
            return (
              <label
                key={idx}
                className="guided-practice-steps__item"
                style={{
                  display: "flex",
                  gap: "10px",
                  alignItems: "flex-start",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: `1px solid ${isChecked ? "#a7f3d0" : "#e2e8f0"}`,
                  background: isChecked ? "#ecfdf5" : "#f8fafc",
                  cursor: completed || completing ? "default" : "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={completed || completing}
                  aria-label={`Step ${idx + 1}: ${stepLabel}`}
                  onChange={(e) =>
                    setCheckedSteps((prev) => ({ ...prev, [idx]: e.target.checked }))
                  }
                  style={{
                    width: "18px",
                    height: "18px",
                    minWidth: "18px",
                    minHeight: "18px",
                    flexShrink: 0,
                    marginTop: "2px",
                    accentColor: "#059669",
                    appearance: "auto",
                    cursor: completed || completing ? "default" : "pointer",
                  }}
                />
                <span style={{ lineHeight: 1.5, color: "#1e293b" }}>
                  {stepLabel}
                  {isOpt && (
                    <span style={{ marginLeft: "6px", fontSize: "0.8em", color: "#64748b" }}>(Optional)</span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      )}
      {!completed && prompts.map((prompt, idx) => {
        const promptLabel = labelOf(prompt);
        const isOpt = isOptionalItem(prompt, promptLabel);
        return (
          <div key={idx} className="sensation-activity__reflection">
            <label htmlFor={`${idOf(activity)}-p-${idx}`}>
              {promptLabel}
              {isOpt && <span style={{ marginLeft: "6px", fontSize: "0.8em", color: "#64748b" }}>(Optional)</span>}
            </label>
            <input
              id={`${idOf(activity)}-p-${idx}`}
              type="text"
              value={responses[idx] || ""}
              disabled={completing}
              onChange={(e) => setResponses((prev) => ({ ...prev, [idx]: e.target.value }))}
              placeholder="Write your response..."
              style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
          </div>
        );
      })}
      <div className="sensation-activity__completion">
        <span role="status">{completed ? "Practice completed" : guidance}</span>
        {!completed && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={!canSubmit || completing}
          >
            {completing ? "Saving..." : "Complete Practice"}
          </button>
        )}
      </div>
    </div>
  );
}

const STRIP_COMPONENT_TAG_RE = /\s*\[(Heedfulness|Mindfulness|Awareness)\]/gi;

export function InteractiveDialogueActivity({ activity, completed, completing, onComplete }) {
  const lines = listOf(activity.dialogue_lines);
  const breakdown = listOf(activity.breakdown_rows);
  const prompts = listOf(activity.prompts);
  const components = listOf(activity.components).length > 0
    ? listOf(activity.components)
    : Array.from(new Set(breakdown.map((row) => row?.component).filter(Boolean)));
  const isComponentIdentification = breakdown.length > 0 && components.length > 0 && prompts.length === 0;

  const [responses, setResponses] = useState({});
  const [selections, setSelections] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const rowKeyOf = (row, idx) => row?.id || `moment-${idx}`;
  const allMomentsSelected = isComponentIdentification
    && breakdown.every((row, idx) => Boolean(selections[rowKeyOf(row, idx)]));
  const correctCount = isComponentIdentification
    ? breakdown.filter((row, idx) => selections[rowKeyOf(row, idx)] === row?.component).length
    : 0;
  const allCorrect = isComponentIdentification && allMomentsSelected && correctCount === breakdown.length;

  const allPromptsFilled = prompts.every((_, i) => Boolean((responses[i] || "").trim()));
  const canFinish = isComponentIdentification
    ? allMomentsSelected
    : (prompts.length === 0 || allPromptsFilled);

  const handleSubmit = async () => {
    if (!canFinish || completed || completing) return;
    if (isComponentIdentification) {
      setSubmitted(true);
      if (allCorrect) {
        await onComplete(idOf(activity), "activity", {
          selections,
          correctCount,
          total: breakdown.length,
        });
      }
      return;
    }
    await onComplete(idOf(activity), "activity", { responses });
  };

  const handleRetry = () => {
    setSelections({});
    setSubmitted(false);
  };

  const showDebrief = isComponentIdentification && (completed || submitted);

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>
      {activity.context && (
        <p style={{ fontSize: "0.9rem", color: "#475569", marginBottom: "8px", fontStyle: "italic" }}>
          {activity.context}
        </p>
      )}
      {lines.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "14px" }}>
          {lines.map((ln, idx) => {
            const speaker = String(ln.speaker || "").replace(STRIP_COMPONENT_TAG_RE, "").trim();
            const text = String(ln.text || "").replace(STRIP_COMPONENT_TAG_RE, "").trim();
            const isThought = /thought/i.test(speaker);
            const isOutcome = /^outcome$/i.test(speaker);
            return (
              <div
                key={idx}
                style={{
                  padding: "8px 12px",
                  background: isOutcome ? "#ecfdf5" : isThought ? "#f8fafc" : "rgba(255,255,255,0.85)",
                  border: `1px solid ${isOutcome ? "#a7f3d0" : "#e2e8f0"}`,
                  borderRadius: "8px",
                  fontStyle: isThought ? "italic" : "normal",
                }}
              >
                <strong>{speaker}:</strong> <span>{text}</span>
              </div>
            );
          })}
        </div>
      )}

      {isComponentIdentification && !completed && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "14px" }}>
          <strong style={{ fontSize: "0.95rem" }}>
            Identify the ethical mindfulness component for each moment:
          </strong>
          {breakdown.map((row, idx) => {
            const key = rowKeyOf(row, idx);
            const selected = selections[key] || "";
            const isRight = selected === row.component;
            return (
              <div
                key={key}
                style={{
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                }}
              >
                <div style={{ marginBottom: "8px", fontWeight: 500 }}>{row.moment}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {components.map((comp) => {
                    const active = selected === comp;
                    return (
                      <button
                        key={comp}
                        type="button"
                        className={`sensation-card ${active ? "is-dragging" : ""}`}
                        aria-pressed={active}
                        disabled={submitted || completing}
                        onClick={() => setSelections((prev) => ({ ...prev, [key]: comp }))}
                      >
                        {comp}
                      </button>
                    );
                  })}
                </div>
                {submitted && (
                  <small style={{ display: "block", marginTop: "6px", color: isRight ? "#166534" : "#991b1b" }}>
                    {isRight ? `✓ ${row.component}` : `✗ You chose ${selected} — Correct: ${row.component}`}
                  </small>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showDebrief && (
        <div
          style={{
            marginBottom: "14px",
            padding: "12px",
            borderRadius: "8px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
          }}
          aria-label="Debrief"
        >
          <strong style={{ display: "block", marginBottom: "8px", color: "#166534" }}>Debrief</strong>
          {breakdown.map((row, idx) => (
            <div key={rowKeyOf(row, idx)} style={{ fontSize: "0.9rem", marginBottom: "6px" }}>
              <strong>{row.component}:</strong> {row.moment} — {row.detail}
            </div>
          ))}
        </div>
      )}

      {!isComponentIdentification && breakdown.length > 0 && (
        <div style={{ marginBottom: "12px" }}>
          {breakdown.map((row, idx) => (
            <div key={idx} style={{ fontSize: "0.9rem", marginBottom: "4px" }}>
              <strong>{row.component}:</strong> {row.moment} — {row.detail}
            </div>
          ))}
        </div>
      )}

      {!completed && prompts.map((promptText, idx) => (
        <div key={idx} className="sensation-activity__reflection">
          <label htmlFor={`${idOf(activity)}-dlg-${idx}`}>{promptText}</label>
          <textarea
            id={`${idOf(activity)}-dlg-${idx}`}
            rows="2"
            value={responses[idx] || ""}
            onChange={(e) => setResponses((prev) => ({ ...prev, [idx]: e.target.value }))}
            placeholder="Write your reflection..."
          />
        </div>
      ))}

      <div className="sensation-activity__completion">
        <span>
          {completed
            ? "Activity completed"
            : isComponentIdentification
              ? submitted
                ? `${correctCount} of ${breakdown.length} correct`
                : `${breakdown.filter((row, idx) => selections[rowKeyOf(row, idx)]).length} of ${breakdown.length} moments identified`
              : "Reflect and submit to complete"}
        </span>
        {!completed && (!isComponentIdentification || !submitted) && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={!canFinish || completing}
          >
            {completing
              ? "Saving..."
              : isComponentIdentification
                ? "Submit Answers"
                : "Submit Reflection"}
          </button>
        )}
        {!completed && isComponentIdentification && submitted && !allCorrect && (
          <button type="button" className="mini-button" onClick={handleRetry}>
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}

export function StructuredPromptsActivity({ activity, completed, completing, onComplete }) {
  const prompts = listOf(activity.prompts);
  const materials = listOf(activity.materials);
  const steps = listOf(activity.steps);
  const rounds = activity?.timer?.enabled ? listOf(activity?.timer?.rounds) : [];
  const [responses, setResponses] = useState({});
  const [activeRoundIdx, setActiveRoundIdx] = useState(0);
  const currentRound = rounds[activeRoundIdx] || null;
  const initialSeconds = Number(currentRound?.duration_seconds) || 90;
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    setTimerRunning(false);
    setSecondsLeft(Number(rounds[activeRoundIdx]?.duration_seconds) || 90);
  }, [activeRoundIdx, activity?.item_id]);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  const allFilled = prompts.length > 0 && prompts.every((_, i) => Boolean((responses[i] || "").trim()));

  const handleSubmit = async () => {
    if (!allFilled || completed || completing) return;
    await onComplete(idOf(activity), "activity", { responses });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>

      {materials.length > 0 && (
        <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0", marginBottom: "10px" }}>
          <strong style={{ fontSize: "0.85rem" }}>Materials:</strong>{" "}
          <span style={{ fontSize: "0.85rem" }}>{materials.join(", ")}</span>
        </div>
      )}

      {rounds.length > 0 && !completed && (
        <div style={{ padding: "12px", borderRadius: "12px", background: "#f0fdf4", border: "1px solid #bbf7d0", marginBottom: "12px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
            {rounds.map((r, rIdx) => (
              <button
                key={r.round || rIdx}
                type="button"
                className="mini-button"
                style={{
                  background: activeRoundIdx === rIdx ? "#059669" : "#ffffff",
                  color: activeRoundIdx === rIdx ? "#ffffff" : "#065f46",
                  border: "1px solid #a7f3d0",
                }}
                onClick={() => setActiveRoundIdx(rIdx)}
              >
                Round {r.round || rIdx + 1}: {r.title}
              </button>
            ))}
          </div>
          {currentRound?.instruction && (
            <p style={{ fontSize: "0.88rem", margin: "0 0 10px", color: "#064e3b" }}>{currentRound.instruction}</p>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "1.25rem", fontWeight: 700, fontVariantNumeric: "tabular-nums", color: secondsLeft === 0 ? "#b91c1c" : "#065f46" }}>
              {formatTime(secondsLeft)}
            </span>
            <button
              type="button"
              className="mini-button"
              onClick={() => {
                if (secondsLeft === 0) setSecondsLeft(initialSeconds);
                setTimerRunning((prev) => !prev);
              }}
            >
              {timerRunning ? "Pause Timer" : secondsLeft === 0 ? "Restart Timer" : "Start Timer"}
            </button>
            <button
              type="button"
              className="mini-button"
              style={{ background: "#ffffff", color: "#334155", border: "1px solid #cbd5e1" }}
              onClick={() => {
                setTimerRunning(false);
                setSecondsLeft(initialSeconds);
              }}
            >
              Reset
            </button>
          </div>
        </div>
      )}

      {steps.length > 0 && !completed && (
        <ol style={{ margin: "0 0 12px", paddingLeft: "20px", fontSize: "0.88rem", display: "flex", flexDirection: "column", gap: "4px", color: "#334155" }}>
          {steps.map((step, sIdx) => (
            <li key={sIdx}>{step}</li>
          ))}
        </ol>
      )}

      {!completed &&
        prompts.map((promptText, idx) => (
          <div key={idx} className="sensation-activity__reflection">
            <label htmlFor={`${idOf(activity)}-sp-${idx}`}>{promptText}</label>
            <textarea
              id={`${idOf(activity)}-sp-${idx}`}
              rows="2"
              value={responses[idx] || ""}
              onChange={(e) => setResponses((prev) => ({ ...prev, [idx]: e.target.value }))}
              placeholder="Write your response..."
            />
          </div>
        ))}
      <div className="sensation-activity__completion">
        <span>{completed ? "Activity completed" : "Complete all prompts to finish"}</span>
        {!completed && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={!allFilled || completing}
          >
            {completing ? "Saving..." : "Submit Activity"}
          </button>
        )}
      </div>
    </div>
  );
}

export function MatchingPairsActivity({ activity, completed, completing, onComplete }) {
  const pairs = listOf(activity.pairs);
  const [selectedTermId, setSelectedTermId] = useState(null);
  const [matches, setMatches] = useState({});
  const [checked, setChecked] = useState(false);

  const shuffledMeanings = useMemo(() => {
    const items = pairs.map((p, idx) => ({
      pairId: p.pair_id || `pair-${idx}`,
      meaning: p.correct_meaning,
    }));
    // Deterministic shuffle by meaning text length & char code so order is mixed without Math.random in render
    return [...items].sort((a, b) => a.meaning.localeCompare(b.meaning));
  }, [pairs]);

  const placedTermIds = new Set(Object.values(matches));
  const unplacedPairs = pairs.filter((p, idx) => !placedTermIds.has(p.pair_id || `pair-${idx}`));
  const allMatched = pairs.length > 0 && Object.keys(matches).length === pairs.length;

  const correctCount = pairs.filter((p, idx) => {
    const pid = p.pair_id || `pair-${idx}`;
    return matches[pid] === pid;
  }).length;
  const allCorrect = allMatched && correctCount === pairs.length;

  const assignTerm = (targetPairId, termPairId) => {
    if (!termPairId || completed) return;
    setChecked(false);
    setMatches((prev) => {
      const next = { ...prev };
      for (const [key, val] of Object.entries(next)) {
        if (val === termPairId) {
          delete next[key];
        }
      }
      next[targetPairId] = termPairId;
      return next;
    });
    setSelectedTermId(null);
  };

  const clearTarget = (targetPairId) => {
    if (completed) return;
    setChecked(false);
    setMatches((prev) => {
      const next = { ...prev };
      delete next[targetPairId];
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!allCorrect || completed || completing) return;
    await onComplete(idOf(activity), "activity", {
      matches,
      score: correctCount,
      total: pairs.length,
    });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>

      {!completed && (
        <div style={{ marginBottom: "12px" }}>
          <p style={{ fontSize: "0.82rem", color: "#475569", marginBottom: "6px" }}>
            Drag a term onto its matching meaning, or click a term and then click a meaning box:
          </p>
          <div className="sensation-activity__items" aria-label="Terms to match">
            {unplacedPairs.map((p, idx) => {
              const pid = p.pair_id || `pair-${idx}`;
              const isSelected = selectedTermId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  className={`sensation-card ${isSelected ? "is-dragging" : ""}`}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", pid);
                    setSelectedTermId(pid);
                  }}
                  onDragEnd={() => setSelectedTermId(null)}
                  onClick={() => setSelectedTermId((cur) => (cur === pid ? null : pid))}
                  aria-pressed={isSelected}
                >
                  {p.term}
                </button>
              );
            })}
            {unplacedPairs.length === 0 && (
              <span style={{ fontSize: "0.85rem", color: "#059669", fontWeight: 500 }}>
                All terms placed! Check your matches below.
              </span>
            )}
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "12px" }}>
        {shuffledMeanings.map(({ pairId, meaning }) => {
          const assignedTermId = matches[pairId];
          const assignedPair = pairs.find((p, idx) => (p.pair_id || `pair-${idx}`) === assignedTermId);
          const isMatchCorrect = checked && assignedTermId === pairId;
          const isMatchWrong = checked && assignedTermId && assignedTermId !== pairId;

          return (
            <div
              key={pairId}
              className={`sensation-drop-zone ${selectedTermId ? "is-ready" : ""}`}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                padding: "10px 12px",
                borderColor: isMatchCorrect ? "#10b981" : isMatchWrong ? "#ef4444" : undefined,
                background: isMatchCorrect ? "#ecfdf5" : isMatchWrong ? "#fef2f2" : undefined,
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId = e.dataTransfer.getData("text/plain") || selectedTermId;
                assignTerm(pairId, droppedId);
              }}
              onClick={() => {
                if (selectedTermId && !completed) {
                  assignTerm(pairId, selectedTermId);
                }
              }}
            >
              <span style={{ fontSize: "0.88rem", color: "#1e293b", flex: 1 }}>{meaning}</span>
              <div style={{ minWidth: "150px", display: "flex", justifyContent: "flex-end" }}>
                {assignedPair ? (
                  <button
                    type="button"
                    className="sensation-card sensation-card--placed"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearTarget(pairId);
                    }}
                    title="Click to remove"
                  >
                    {assignedPair.term} ×
                  </button>
                ) : (
                  <span className="sensation-drop-zone__hint">Drop term here</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {checked && !completed && (
        <div
          role="status"
          style={{
            padding: "8px 12px",
            borderRadius: "10px",
            marginBottom: "10px",
            fontSize: "0.88rem",
            background: allCorrect ? "#ecfdf5" : "#fffbeb",
            border: `1px solid ${allCorrect ? "#a7f3d0" : "#fde68a"}`,
            color: allCorrect ? "#065f46" : "#92400e",
          }}
        >
          {allCorrect
            ? `All ${pairs.length} matches are correct! Click Submit Activity to save your progress.`
            : `${correctCount} of ${pairs.length} correct. Click any mismatched term to adjust and check again.`}
        </div>
      )}

      <div className="sensation-activity__completion">
        <span>
          {completed
            ? "Activity completed"
            : `${Object.keys(matches).length} of ${pairs.length} matched`}
        </span>
        {!completed && (
          <div style={{ display: "flex", gap: "8px" }}>
            {!allCorrect && (
              <button
                type="button"
                className="mini-button"
                disabled={!allMatched}
                onClick={() => setChecked(true)}
              >
                Check Matches
              </button>
            )}
            <button
              type="button"
              className="mini-button"
              onClick={handleSubmit}
              disabled={!allCorrect || completing}
            >
              {completing ? "Saving..." : "Submit Activity"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function StrategySelectionActivity({ activity, completed, completing, onComplete }) {
  const strategies = listOf(activity.strategies);
  const reflectionQuestions = listOf(activity.reflection_questions);
  const hasReflectionQuestions = reflectionQuestions.length > 0;
  const [selectedIds, setSelectedIds] = useState([]);
  const [notesByStrategy, setNotesByStrategy] = useState({});
  const [reflectionAnswers, setReflectionAnswers] = useState({});

  const toggleStrategy = (sid) => {
    if (completed) return;
    setSelectedIds((prev) =>
      hasReflectionQuestions
        ? [sid]
        : prev.includes(sid)
          ? prev.filter((id) => id !== sid)
          : [...prev, sid],
    );
  };

  const canFinish = selectedIds.length > 0;

  const handleSubmit = async () => {
    if (!canFinish || completed || completing) return;
    const reflectionParts = [];
    if (hasReflectionQuestions) {
      reflectionQuestions.forEach((q, idx) => {
        const ans = String(reflectionAnswers[idx] || "").trim();
        if (ans) reflectionParts.push(`${q}: ${ans}`);
      });
    } else {
      strategies.forEach((s) => {
        const note = String(notesByStrategy[s.id] || "").trim();
        if (note) reflectionParts.push(`${s.title}: ${note}`);
      });
    }
    await onComplete(idOf(activity), "activity", {
      selected_strategies: selectedIds,
      notes_by_strategy: notesByStrategy,
      reflection: reflectionParts.join("\n"),
    });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "12px" }}>
        {strategies.map((s) => {
          const isSelected = selectedIds.includes(s.id);
          return (
            <div
              key={s.id}
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                border: `1px solid ${isSelected ? "#059669" : "#cbd5e1"}`,
                background: isSelected ? "#ecfdf5" : "#ffffff",
              }}
            >
              <button
                type="button"
                disabled={completed}
                onClick={() => toggleStrategy(s.id)}
                aria-pressed={isSelected}
                style={{
                  width: "100%",
                  textAlign: "left",
                  background: "transparent",
                  border: "none",
                  padding: 0,
                  cursor: completed ? "default" : "pointer",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <strong style={{ fontSize: "0.95rem", color: "#0f172a" }}>{s.title}</strong>
                  <span style={{ fontSize: "0.8rem", fontWeight: 600, color: isSelected ? "#059669" : "#64748b" }}>
                    {isSelected ? "✓ Selected" : "Select"}
                  </span>
                </div>
                <p style={{ margin: "4px 0 0", fontSize: "0.88rem", color: "#334155" }}>{s.description}</p>
              </button>

              {!hasReflectionQuestions && isSelected && !completed && (
                <div style={{ marginTop: "8px" }}>
                  <input
                    type="text"
                    value={notesByStrategy[s.id] || ""}
                    onChange={(e) => setNotesByStrategy((prev) => ({ ...prev, [s.id]: e.target.value }))}
                    placeholder="Write one example for this strategy (optional)..."
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      fontSize: "0.85rem",
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {hasReflectionQuestions && !completed && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.9rem", color: "#1e293b" }}>Reflection Questions (Optional)</strong>
          {reflectionQuestions.map((q, idx) => (
            <div key={idx} className="sensation-activity__reflection">
              <label htmlFor={`${idOf(activity)}-rq-${idx}`}>{q}</label>
              <textarea
                id={`${idOf(activity)}-rq-${idx}`}
                rows="2"
                value={reflectionAnswers[idx] || ""}
                onChange={(e) => setReflectionAnswers((prev) => ({ ...prev, [idx]: e.target.value }))}
                placeholder="Write a short response (optional)..."
              />
            </div>
          ))}
        </div>
      )}

      <div className="sensation-activity__completion">
        <span>
          {completed
            ? "Activity completed"
            : canFinish
              ? `${selectedIds.length} ${selectedIds.length === 1 ? "strategy" : "strategies"} selected`
              : hasReflectionQuestions
                ? "Select a strategy to continue"
                : "Select at least one strategy to continue"}
        </span>
        {!completed && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={!canFinish || completing}
          >
            {completing ? "Saving..." : "Finish Activity"}
          </button>
        )}
      </div>
    </div>
  );
}

export function InterdependenceMealActivity({ activity, completed, completing, onComplete }) {
  const rolesExample = listOf(activity.roles_example);
  const secondTask = activity.second_task || null;
  const [roleName, setRoleName] = useState("");
  const [peopleCount, setPeopleCount] = useState("1");
  const [userRoles, setUserRoles] = useState([]);
  const [showExamples, setShowExamples] = useState(false);
  const [secondTaskNotes, setSecondTaskNotes] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning || secondsLeft <= 0) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, secondsLeft]);

  const addRole = () => {
    const trimmed = roleName.trim();
    if (!trimmed) return;
    const count = Math.max(1, parseInt(peopleCount, 10) || 1);
    setUserRoles((prev) => [...prev, { role: trimmed, estimated_people: count }]);
    setRoleName("");
    setPeopleCount("1");
  };

  const totalPeople = userRoles.reduce((sum, r) => sum + r.estimated_people, 0);
  const canFinish = userRoles.length > 0 || Boolean(secondTaskNotes.trim());

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  const handleSubmit = async () => {
    if (!canFinish || completed || completing) return;
    await onComplete(idOf(activity), "activity", {
      roles: userRoles,
      total_roles: userRoles.length,
      total_people: totalPeople,
      reflection: secondTaskNotes.trim(),
    });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>

      {!completed && (
        <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#f0fdf4", border: "1px solid #bbf7d0", marginBottom: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
            <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", color: secondsLeft === 0 ? "#b91c1c" : "#065f46" }}>
              3-Minute Timer: {formatTime(secondsLeft)}
            </span>
            <div style={{ display: "flex", gap: "6px" }}>
              <button
                type="button"
                className="mini-button"
                onClick={() => {
                  if (secondsLeft === 0) setSecondsLeft(180);
                  setTimerRunning((p) => !p);
                }}
              >
                {timerRunning ? "Pause" : secondsLeft === 0 ? "Restart" : "Start Timer"}
              </button>
              <button
                type="button"
                className="mini-button"
                style={{ background: "#ffffff", color: "#334155", border: "1px solid #cbd5e1" }}
                onClick={() => setShowExamples((p) => !p)}
              >
                {showExamples ? "Hide Example" : `View Example (${activity.example_total_roles || rolesExample.length} roles)`}
              </button>
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <input
              type="text"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addRole();
                }
              }}
              placeholder="Role (e.g. Farmer, Driver, Cook)"
              style={{ flex: "1 1 180px", padding: "7px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.88rem" }}
            />
            <input
              type="number"
              min="1"
              value={peopleCount}
              onChange={(e) => setPeopleCount(e.target.value)}
              aria-label="Estimated people"
              style={{ width: "80px", padding: "7px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.88rem" }}
            />
            <button type="button" className="mini-button" onClick={addRole} disabled={!roleName.trim()}>
              Add Role
            </button>
          </div>

          {userRoles.length > 0 && (
            <div style={{ marginTop: "10px" }}>
              <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "#065f46", marginBottom: "6px" }}>
                Your list: {userRoles.length} role(s), {totalPeople} estimated people
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {userRoles.map((r, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="sensation-card sensation-card--placed"
                    onClick={() => setUserRoles((prev) => prev.filter((_, i) => i !== idx))}
                    title="Click to remove"
                  >
                    {r.role} ({r.estimated_people}) ×
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {showExamples && rolesExample.length > 0 && (
        <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.88rem" }}>
            Example: {activity.example_total_roles || rolesExample.length} roles, {activity.example_total_people || ""} people
          </strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px" }}>
            {rolesExample.map((item, idx) => (
              <span key={idx} className="sensation-card" style={{ cursor: "default" }}>
                {item.role} ({item.estimated_people})
              </span>
            ))}
          </div>
        </div>
      )}

      {secondTask && (
        <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#fffbeb", border: "1px solid #fde68a", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.92rem", color: "#92400e" }}>{secondTask.title}</strong>
          <p style={{ margin: "4px 0 8px", fontSize: "0.86rem", color: "#78350f" }}>{secondTask.instructions}</p>
          {Array.isArray(secondTask.examples) && secondTask.examples.length > 0 && (
            <ul style={{ margin: "0 0 8px", paddingLeft: "18px", fontSize: "0.82rem", color: "#78350f" }}>
              {secondTask.examples.map((ex, i) => (
                <li key={i}>{ex}</li>
              ))}
            </ul>
          )}
          {!completed && (
            <textarea
              rows="3"
              value={secondTaskNotes}
              onChange={(e) => setSecondTaskNotes(e.target.value)}
              placeholder="List things that did not go wrong today because others did their jobs..."
              style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #fcd34d", fontSize: "0.88rem", background: "#ffffff" }}
            />
          )}
        </div>
      )}

      <div className="sensation-activity__completion">
        <span>{completed ? "Activity completed" : "Add at least one role or note to finish"}</span>
        {!completed && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={!canFinish || completing}
          >
            {completing ? "Saving..." : "Finish Activity"}
          </button>
        )}
      </div>
    </div>
  );
}

export function NaikanPracticeActivity({ activity, completed, completing, onComplete }) {
  const steps = listOf(activity.steps);
  const questions = listOf(activity.questions);
  const [checkedSteps, setCheckedSteps] = useState({});
  const [answers, setAnswers] = useState({});

  const allStepsChecked = steps.length === 0 || steps.every((_, idx) => Boolean(checkedSteps[idx]));
  const hasAnswer = questions.some((q, idx) => String(answers[q.id || idx] || "").trim().length > 0);
  const canFinish = allStepsChecked && (questions.length === 0 || hasAnswer);

  const handleSubmit = async () => {
    if (!canFinish || completed || completing) return;
    const summary = questions
      .map((q, idx) => {
        const val = String(answers[q.id || idx] || "").trim();
        return val ? `${q.question} ${val}` : "";
      })
      .filter(Boolean)
      .join("\n");
    await onComplete(idOf(activity), "activity", {
      checked_steps: checkedSteps,
      answers,
      reflection: summary,
    });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>

      {activity.important_note && (
        <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#fffbeb", border: "1px solid #fde68a", marginBottom: "12px", fontSize: "0.86rem", color: "#92400e" }}>
          <strong>Important:</strong> {activity.important_note}
        </div>
      )}

      {steps.length > 0 && !completed && (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.9rem" }}>Practice Steps</strong>
          {steps.map((step, idx) => (
            <label key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "0.88rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={Boolean(checkedSteps[idx])}
                onChange={(e) => setCheckedSteps((prev) => ({ ...prev, [idx]: e.target.checked }))}
                style={{ marginTop: "3px" }}
              />
              <span>{step}</span>
            </label>
          ))}
        </div>
      )}

      {!completed && questions.map((q, idx) => {
        const qKey = q.id || idx;
        return (
          <div key={qKey} className="sensation-activity__reflection">
            <label htmlFor={`${idOf(activity)}-naikan-${qKey}`}>
              {idx + 1}. {q.question}
            </label>
            {q.purpose && (
              <small style={{ display: "block", color: "#64748b", marginBottom: "4px" }}>{q.purpose}</small>
            )}
            <textarea
              id={`${idOf(activity)}-naikan-${qKey}`}
              rows="2"
              value={answers[qKey] || ""}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [qKey]: e.target.value }))}
              placeholder="Write your specific examples..."
            />
          </div>
        );
      })}

      <div className="sensation-activity__completion">
        <span>
          {completed
            ? "Practice completed"
            : !allStepsChecked
              ? "Check all steps above to continue"
              : !hasAnswer
                ? "Write at least one Naikan response to finish"
                : "Ready to save"}
        </span>
        {!completed && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={!canFinish || completing}
          >
            {completing ? "Saving..." : "Complete Practice"}
          </button>
        )}
      </div>
    </div>
  );
}

const buildInitialOrder = (stages, correctOrder) => {
  const list = listOf(stages).map((s, idx) =>
    typeof s === "string" ? { id: `stage-${idx}`, text: s } : { id: s.id || `stage-${idx}`, text: s.text || s.name || "" },
  );
  if (list.length <= 1) return list;
  const rotated = [...list.slice(2), list[0], list[1]].filter(Boolean);
  const matchesCorrect = rotated.every((item, idx) => item.text === correctOrder[idx]);
  return matchesCorrect ? [...list].reverse() : rotated;
};

export function SequenceOrderingActivity({ activity, completed, completing, onComplete }) {
  const correctOrder = listOf(activity.correct_order);
  const [orderedStages, setOrderedStages] = useState(() => buildInitialOrder(activity.stages, correctOrder));
  const [dragIndex, setDragIndex] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  const stageText = (stage) => stage?.text || "";
  const correctCount = orderedStages.filter((stage, idx) => stageText(stage) === correctOrder[idx]).length;
  const allCorrect = orderedStages.length > 0 && orderedStages.length === correctOrder.length && correctCount === correctOrder.length;

  const moveStage = (fromIndex, toIndex) => {
    if (submitted || completed || toIndex < 0 || toIndex >= orderedStages.length || fromIndex === toIndex) return;
    setOrderedStages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleSubmit = async () => {
    if (submitted || completed || orderedStages.length === 0) return;
    setSubmitted(true);
    if (allCorrect && !completing) {
      await onComplete(idOf(activity), "activity", {
        order: orderedStages.map(stageText),
      });
    }
  };

  const handleRetry = () => {
    setOrderedStages(buildInitialOrder(activity.stages, correctOrder));
    setDragIndex(null);
    setSubmitted(false);
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "10px" }} aria-label="Stages to order">
        {orderedStages.map((stage, idx) => {
          const isRight = submitted && stageText(stage) === correctOrder[idx];
          return (
            <div
              key={stage.id}
              draggable={!submitted && !completed}
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null) {
                  moveStage(dragIndex, idx);
                  setDragIndex(null);
                }
              }}
              onDragEnd={() => setDragIndex(null)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                padding: "10px 12px",
                borderRadius: "10px",
                border: submitted
                  ? `1px solid ${isRight ? "#86efac" : "#fca5a5"}`
                  : "1px solid #e5e7eb",
                backgroundColor: submitted
                  ? (isRight ? "#f0fdf4" : "#fef2f2")
                  : (dragIndex === idx ? "#ecfdf5" : "#ffffff"),
                cursor: !submitted && !completed ? "grab" : "default",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "24px",
                    height: "24px",
                    borderRadius: "999px",
                    backgroundColor: "#eef2ff",
                    color: "#3730a3",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.9rem", color: "#111827" }}>
                    {stageText(stage)}
                  </div>
                  {submitted && (
                    <small style={{ color: isRight ? "#166534" : "#991b1b" }}>
                      {isRight ? "✓ Correct position" : `✗ Expected here: ${correctOrder[idx]}`}
                    </small>
                  )}
                </div>
              </div>

              {!submitted && !completed && (
                <div style={{ display: "flex", gap: "4px" }}>
                  <button
                    type="button"
                    className="mini-button"
                    style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                    disabled={idx === 0}
                    onClick={() => moveStage(idx, idx - 1)}
                    aria-label={`Move ${stageText(stage)} up`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="mini-button"
                    style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                    disabled={idx === orderedStages.length - 1}
                    onClick={() => moveStage(idx, idx + 1)}
                    aria-label={`Move ${stageText(stage)} down`}
                  >
                    ↓
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="sensation-activity__completion" style={{ marginTop: "14px" }}>
        <span>
          {completed
            ? "Activity completed"
            : submitted
              ? `${correctCount} of ${correctOrder.length} stages in correct position`
              : "Drag stages or use ↑ / ↓ buttons to arrange in order"}
        </span>
        {!completed && !submitted && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={completing}
          >
            {completing ? "Saving..." : "Submit Order"}
          </button>
        )}
        {!completed && submitted && !allCorrect && (
          <button type="button" className="mini-button" onClick={handleRetry}>
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}
