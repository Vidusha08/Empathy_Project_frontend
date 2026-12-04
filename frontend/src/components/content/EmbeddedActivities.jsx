import { useState } from "react";
import { DEFAULT_SENSATION_CATEGORIES } from "../../utils/embeddedActivityMeta";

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
  const [selectedOption, setSelectedOption] = useState(null);
  const [checked, setChecked] = useState(false);

  const options = listOf(activity.options);
  const bestAnswer = activity.best_answer || activity.bestAnswer || "B";
  const feedback = activity.feedback || {};
  const isCorrect = selectedOption === bestAnswer;

  const checkAnswer = () => {
    if (!selectedOption || checked) return;
    setChecked(true);
  };

  const finishActivity = async () => {
    if (!checked || completed || completing) return;
    await onComplete(idOf(activity), "activity", { selectedOption });
  };

  return (
    <div className="scenario-choice-activity">
      <p className="scenario-choice-activity__instructions">{activity.instructions}</p>
      <div className="scenario-choice-activity__scenario">
        <span className="scenario-choice-activity__label">Situation</span>
        <p>{activity.scenario}</p>
      </div>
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
                onClick={() => !checked && setSelectedOption(optionId)}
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
        <button
          type="button"
          className="mini-button"
          onClick={checkAnswer}
          disabled={!selectedOption || checked}
        >
          Check Answer
        </button>
      )}
      {checked && (
        <div
          className={`scenario-choice-feedback ${isCorrect ? "is-correct" : "is-incorrect"}`}
          role="status"
        >
          <strong>{isCorrect ? "Correct" : "Try again"}</strong>
          <p>{feedback[selectedOption] || feedback[isCorrect ? "correct" : "incorrect"]}</p>
        </div>
      )}
      <div className="scenario-choice-activity__completion">
        <span>
          {completed
            ? "Activity completed"
            : checked
              ? "Answer checked"
              : "Choose an answer to continue"}
        </span>
        {!completed && checked && (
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

  const placedCount = items.filter((item) => placements[item.id]).length;
  const allPlaced = items.length > 0 && placedCount === items.length;
  const correctCount = selfCategorize
    ? placedCount
    : items.filter((item) => placements[item.id] === item.correct_bucket).length;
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
                  const isRight = selfCategorize || item.correct_bucket === bucket;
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
                          {isRight ? "✓ " : `✗ (${item.correct_bucket}) `}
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

  const canFinish = selectedParts.length > 0 && selectedSensations.length > 0;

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

      <div className="sensation-activity__completion">
        <span>
          {completed
            ? "Activity completed"
            : `${selectedParts.length} body area(s), ${selectedSensations.length} sensation(s) selected`}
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

export function GuidedPracticeStepsActivity({ activity, completed, completing, onComplete }) {
  const steps = listOf(activity.steps);
  const prompts = listOf(activity.prompts);
  const [checkedSteps, setCheckedSteps] = useState({});
  const [responses, setResponses] = useState({});

  const allStepsChecked = steps.every((_, i) => Boolean(checkedSteps[i]));
  const allPromptsFilled = prompts.every((_, i) => Boolean((responses[i] || "").trim()));
  const canFinish = (steps.length > 0 || prompts.length > 0) && allStepsChecked && allPromptsFilled;

  const handleSubmit = async () => {
    if (!canFinish || completed || completing) return;
    await onComplete(idOf(activity), "activity", { responses });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>
      {!completed && (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "12px" }}>
            {steps.map((stepText, idx) => (
              <label key={idx} style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
                <input
                  type="checkbox"
                  checked={Boolean(checkedSteps[idx])}
                  onChange={(e) =>
                    setCheckedSteps((prev) => ({ ...prev, [idx]: e.target.checked }))
                  }
                />
                <span>{stepText}</span>
              </label>
            ))}
          </div>
          {prompts.map((promptText, idx) => (
            <div key={idx} className="sensation-activity__reflection">
              <label htmlFor={`${idOf(activity)}-p-${idx}`}>{promptText}</label>
              <input
                id={`${idOf(activity)}-p-${idx}`}
                type="text"
                value={responses[idx] || ""}
                onChange={(e) => setResponses((prev) => ({ ...prev, [idx]: e.target.value }))}
                placeholder="Write your response..."
                style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
              />
            </div>
          ))}
        </>
      )}
      <div className="sensation-activity__completion">
        <span>{completed ? "Practice completed" : "Check each step and fill all prompts"}</span>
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

export function InteractiveDialogueActivity({ activity, completed, completing, onComplete }) {
  const lines = listOf(activity.dialogue_lines);
  const breakdown = listOf(activity.breakdown_rows);
  const prompts = listOf(activity.prompts);
  const [responses, setResponses] = useState({});

  const allPromptsFilled = prompts.every((_, i) => Boolean((responses[i] || "").trim()));
  const canFinish = prompts.length === 0 || allPromptsFilled;

  const handleSubmit = async () => {
    if (!canFinish || completed || completing) return;
    await onComplete(idOf(activity), "activity", { responses });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>
      <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "12px" }}>
        {lines.map((ln, idx) => (
          <div key={idx} style={{ padding: "6px 10px", background: "rgba(255,255,255,0.65)", borderRadius: "8px" }}>
            <strong>{ln.speaker}:</strong> <span>{ln.text}</span>
          </div>
        ))}
      </div>
      {breakdown.length > 0 && (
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
        <span>{completed ? "Dialogue activity completed" : "Reflect and submit to complete"}</span>
        {!completed && (
          <button
            type="button"
            className="mini-button"
            onClick={handleSubmit}
            disabled={!canFinish || completing}
          >
            {completing ? "Saving..." : "Submit Reflection"}
          </button>
        )}
      </div>
    </div>
  );
}

export function StructuredPromptsActivity({ activity, completed, completing, onComplete }) {
  const prompts = listOf(activity.prompts);
  const [responses, setResponses] = useState({});

  const allFilled = prompts.length > 0 && prompts.every((_, i) => Boolean((responses[i] || "").trim()));

  const handleSubmit = async () => {
    if (!allFilled || completed || completing) return;
    await onComplete(idOf(activity), "activity", { responses });
  };

  return (
    <div className="sensation-activity">
      <p className="sensation-activity__instructions">{activity.instructions}</p>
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
