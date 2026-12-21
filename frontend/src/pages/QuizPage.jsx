import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { getSkill } from "../api/contentApi";
import progressApi from "../api/progressApi";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { filterQuizItem } from "../utils/contentPageFilter";
import "./QuizPage.css";

const listOf = (value) => (Array.isArray(value) ? value : []);

const itemIdOf = (item) =>
  item?.item_id || item?.quiz_id || item?.id || item?.quizId;

const findQuiz = (skill, itemId) => {
  const skillLevelQuiz = skill?.quiz || skill?.final_quiz || skill?.skill?.quiz || skill?.skill?.final_quiz;
  if (skillLevelQuiz && itemIdOf(skillLevelQuiz) === itemId) {
    return skillLevelQuiz;
  }
  const objectives = listOf(skill?.objectives);
  return objectives
    .flatMap((objective) => listOf(objective?.items || objective?.learning_items))
    .find((item) => itemIdOf(item) === itemId && ["quiz", "assessment"].includes(item?.type || item?.item_type));
};

const answerOf = (question) =>
  question?.answer ?? question?.correct_answer ?? question?.correctAnswer;

function QuizPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const skillId = searchParams.get("skill") || location.state?.skillId;
  const itemId = searchParams.get("item") || itemIdOf(location.state?.quiz);
  const [quiz, setQuiz] = useState(() => filterQuizItem(location.state?.quiz || null));
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(!quiz && Boolean(skillId));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (quiz || !skillId) return;

    let cancelled = false;
    async function loadQuiz() {
      try {
        const skill = await getSkill(skillId);
        const item = filterQuizItem(findQuiz(skill, itemId));
        if (!item) throw new Error("The requested quiz could not be found.");
        if (!cancelled) setQuiz(item);
      } catch (loadError) {
        if (!cancelled) setError(loadError.message || "Unable to load this quiz.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadQuiz();
    return () => {
      cancelled = true;
    };
  }, [itemId, quiz, skillId]);

  const questions = useMemo(() => listOf(quiz?.questions), [quiz]);
  const quizId = itemIdOf(quiz) || itemId;
  const passingScore = Number.isFinite(result?.passingScore)
    ? result.passingScore
    : Number.isFinite(quiz?.passing_score)
      ? quiz.passing_score
      : 80;
  const missingActivity = result?.missingCompletionItems?.find(
    (item) => ["activity", "practice"].includes(item.type),
  );

  const selectAnswer = (questionIndex, answer) => {
    setAnswers((current) => ({ ...current, [questionIndex]: answer }));
  };

  const submitQuiz = async (event) => {
    event.preventDefault();
    if (!questions.length || submitting) return;

    setError("");

    if (!skillId || !quizId) {
      setError("This quiz is missing a stable skill or item ID.");
      return;
    }

    const submissionAnswers = questions.reduce((acc, question, index) => {
      const key = question?.question_id || String(index);
      if (answers[index] !== undefined) {
        acc[key] = answers[index];
      }
      return acc;
    }, {});

    try {
      setSubmitting(true);
      const saved = await progressApi.completeItem(
        skillId,
        quizId,
        "quiz",
        "skills_page",
        { answers: submissionAnswers },
        undefined,
        { completionItem: quiz },
      );
      const serverScore = saved.quiz_score ?? saved.score ?? 0;
      const serverCorrect = saved.quiz_correct ?? 0;
      const serverTotal = saved.quiz_total ?? questions.length;
      setResult({
        correct: serverCorrect,
        total: serverTotal,
        score: serverScore,
        passingScore: saved.passing_score ?? passingScore,
        completed: saved.quiz_passed === true,
        skillCompleted: saved.skill_completed === true,
        isSkillQuiz: Boolean(saved.final_quiz),
        objectiveCompleted: saved.objective_completed === true,
        completedObjective: saved.completed_objective,
        nextObjective: saved.next_incomplete_objective,
        missingConditions: saved.missing_completion_conditions || [],
        missingCompletionItems: saved.missing_completion_items || [],
      });
    } catch (submitError) {
      setError(submitError?.data?.error || submitError.message || "Unable to save quiz progress.");
    } finally {
      setSubmitting(false);
    }
  };

  const retry = () => {
    setAnswers({});
    setResult(null);
    setError("");
  };

  if (loading) return <main className="quiz-page quiz-page--state"><div className="quiz-skeleton" aria-label="Loading quiz" /><LoadingSpinner label="Loading quiz" /></main>;
  if (error && !quiz) return <main className="quiz-page quiz-page--state"><p role="alert">{error}</p><Link to="/content">Back to content</Link></main>;
  if (!quiz) return <main className="quiz-page quiz-page--state"><p role="alert">Quiz data is unavailable.</p><Link to="/content">Back to content</Link></main>;

  return (
    <main className="quiz-page max-w-3xl mx-auto">
      <header className="quiz-page__header mb-6">
        <Link to="/content" className="text-indigo-600">← Back to content</Link>
        <h1 className="text-2xl font-bold mt-4">{quiz.title || "Quiz"}</h1>
        {quiz.description || quiz.content ? <p className="mt-2 text-gray-600">{quiz.description || quiz.content}</p> : null}
      </header>

      {error && <p className="mt-4 text-red-600" role="alert">{error}</p>}

      {result && (
        <div className="quiz-result mt-6 rounded-xl border p-4" role="status">
          <strong>Score: {result.score}% ({result.correct}/{result.total})</strong>
          {result.completed
            ? result.skillCompleted || result.isSkillQuiz
              ? (
                <div className="mt-1 text-green-700">
                  <p>
                    {result.skillCompleted
                      ? "Skill quiz passed and saved! This skill is now completed."
                      : "Skill quiz passed and saved! Your skill progress has been updated."}
                  </p>
                </div>
              )
              : result.objectiveCompleted
              ? (
                <div className="mt-1 text-green-700">
                  <p>{result.completedObjective?.title || "Learning objective"} completed. Both its activity and quiz are saved.</p>
                  {result.nextObjective?.title
                    ? <p className="mt-1">Next objective: {result.nextObjective.title}.</p>
                    : <p className="mt-1">There are no remaining objectives in this skill.</p>}
                </div>
              )
              : (
                  <p className="mt-1 text-amber-700">
                    Quiz passed and saved.{" "}
                    {missingActivity?.title
                      ? `Complete the activity "${missingActivity.title}" to finish this objective.`
                      : "Complete the objective's approved activity to finish this objective."}
                  </p>
                )
            : result.score < passingScore
              ? <p className="text-amber-700 mt-1">Your attempt was saved. You need at least {passingScore}% to pass this quiz.</p>
              : null}
        </div>
      )}

      {!result?.completed && questions.length > 0 && (
        <form onSubmit={submitQuiz} className="mt-6 space-y-6">
          {questions.map((question, index) => (
            <fieldset key={question.question_id || index} className="quiz-question rounded-xl border p-4">
              <legend className="font-semibold">{index + 1}. {question.question}</legend>
              <div className="mt-3 space-y-2">
                {listOf(question.options).map((option) => (
                  <label key={option} className="flex gap-2 items-center">
                    <input
                      type="radio"
                      name={`question-${index}`}
                      value={option}
                      checked={answers[index] === option}
                      onChange={() => selectAnswer(index, option)}
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button type="submit" disabled={submitting || questions.some((_, index) => answers[index] === undefined)} className="px-4 py-2 rounded-lg bg-indigo-600 text-white disabled:opacity-50">
            {submitting ? "Saving..." : "Submit quiz"}
          </button>
        </form>
      )}

      {questions.length === 0 && (
        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800" role="status">
          This curriculum quiz does not yet contain any questions, so it cannot be completed.
        </p>
      )}

      {result && !result.completed && result.score < passingScore && (
        <button type="button" onClick={retry} className="mt-4 px-4 py-2 rounded-lg border">
          Retry quiz
        </button>
      )}
    </main>
  );
}

export default QuizPage;
