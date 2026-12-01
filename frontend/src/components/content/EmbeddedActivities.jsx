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
    await onComplete(idOf(activity), "activity");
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
    await onComplete(idOf(activity), "activity");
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

